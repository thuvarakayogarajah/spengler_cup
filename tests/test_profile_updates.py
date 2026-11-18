"""Account edits against SQLite only; no match files or running databases are accessed."""

import unittest

from fastapi import HTTPException
from pydantic import ValidationError
from sqlalchemy import create_engine, text

from backend.app.auth import (
    KnowledgeLevelUpdate,
    ProfileUpdate,
    update_knowledge_level,
    update_profile,
)


class ProfileUpdateTests(unittest.TestCase):
    def setUp(self):
        self.engine = create_engine("sqlite://")
        with self.engine.begin() as connection:
            connection.execute(
                text("""CREATE TABLE fans (
                fan_id INTEGER PRIMARY KEY, nickname TEXT, team TEXT, email_normalized TEXT,
                level TEXT DEFAULT 'beginner',
                team_chosen BOOLEAN NOT NULL DEFAULT 1
            )""")
            )
            connection.execute(text("CREATE TABLE answers (fan_id INTEGER)"))
            connection.execute(
                text("""INSERT INTO fans (fan_id, nickname, team, email_normalized) VALUES
                (1, 'First', 'HC Davos', 'one@example.com'),
                (2, 'Taken', 'SCL Tigers', 'two@example.com')""")
            )
        self.fan = {
            "fan_id": 1,
            "nickname": "First",
            "team": "HC Davos",
            "level": "beginner",
            "registered": True,
            "email_verified": True,
        }

    def tearDown(self):
        self.engine.dispose()

    def update(self, nickname="Changed", team="HC Davos"):
        return update_profile(ProfileUpdate(nickname=nickname, team=team), self.fan, self.engine)

    def test_nickname_update_keeps_registration_team_and_other_accounts_unchanged(self):
        result = self.update("  Changed  ")
        self.assertEqual(result["nickname"], "Changed")
        self.assertEqual(result["level"], "beginner")
        with self.engine.connect() as connection:
            rows = connection.execute(text("SELECT nickname, team FROM fans ORDER BY fan_id")).all()
        self.assertEqual(
            [tuple(row) for row in rows], [("Changed", "HC Davos"), ("Taken", "SCL Tigers")]
        )

    def test_duplicate_account_nickname_is_rejected_case_insensitively(self):
        with self.assertRaises(HTTPException) as caught:
            self.update("taken")
        self.assertEqual(caught.exception.status_code, 409)

    def test_whitespace_nickname_is_rejected(self):
        with self.assertRaises(HTTPException) as caught:
            self.update("  ")
        self.assertEqual(caught.exception.status_code, 422)

    def test_invalid_team_and_overlong_nickname_are_rejected(self):
        for payload in (
            {"nickname": "Valid", "team": "Invented"},
            {"nickname": "x" * 41, "team": "HC Davos"},
        ):
            with self.subTest(payload=payload), self.assertRaises(ValidationError):
                ProfileUpdate(**payload)

    def test_registered_fan_cannot_change_team_before_any_answers(self):
        with self.assertRaises(HTTPException) as caught:
            self.update(team="SCL Tigers")
        self.assertEqual(caught.exception.status_code, 409)
        with self.engine.connect() as connection:
            saved = connection.execute(
                text("SELECT nickname, team FROM fans WHERE fan_id = 1")
            ).one()
        self.assertEqual(tuple(saved), ("First", "HC Davos"))

    def test_registration_locks_team_even_before_email_verification(self):
        self.fan["email_verified"] = False
        with self.assertRaises(HTTPException) as caught:
            self.update(team="SCL Tigers")
        self.assertEqual(caught.exception.status_code, 409)

    def test_answered_fan_cannot_move_points_to_another_team(self):
        with self.engine.begin() as connection:
            connection.execute(text("INSERT INTO answers VALUES (1)"))
        with self.assertRaises(HTTPException) as caught:
            self.update(team="SCL Tigers")
        self.assertEqual(caught.exception.status_code, 409)
        # Nickname edits with the same team are still allowed.
        self.assertEqual(self.update()["nickname"], "Changed")

    def test_google_account_without_a_chosen_team_picks_it_once(self):
        with self.engine.begin() as connection:
            connection.execute(text("UPDATE fans SET team_chosen = 0 WHERE fan_id = 1"))
        result = self.update("Picked", team="SCL Tigers")
        self.assertEqual((result["team"], result["team_chosen"]), ("SCL Tigers", True))
        with self.engine.connect() as connection:
            saved = connection.execute(
                text("SELECT nickname, team, team_chosen FROM fans WHERE fan_id = 1")
            ).one()
        self.assertEqual(tuple(saved), ("Picked", "SCL Tigers", 1))
        # From now on the team is fixed like after any registration.
        with self.assertRaises(HTTPException) as caught:
            self.update("Picked", team="HC Davos")
        self.assertEqual(caught.exception.status_code, 409)

    def test_confirming_the_placeholder_team_also_fixes_it(self):
        with self.engine.begin() as connection:
            connection.execute(text("UPDATE fans SET team_chosen = 0 WHERE fan_id = 1"))
        self.update("First", team="HC Davos")
        with self.assertRaises(HTTPException):
            self.update("First", team="SCL Tigers")

    def test_guest_cannot_edit_an_account(self):
        self.fan["registered"] = False
        with self.assertRaises(HTTPException) as caught:
            self.update()
        self.assertEqual(caught.exception.status_code, 403)

    def test_level_can_switch_both_ways_after_answering_without_changing_identity(self):
        with self.engine.begin() as connection:
            connection.execute(text("INSERT INTO answers VALUES (1)"))
        for level in ("expert", "beginner"):
            result = update_knowledge_level(
                KnowledgeLevelUpdate(level=level), self.fan, self.engine
            )
            self.assertEqual(result["level"], level)
            with self.engine.connect() as connection:
                rows = connection.execute(
                    text("SELECT nickname, team, level FROM fans ORDER BY fan_id")
                ).all()
            self.assertEqual(tuple(rows[0]), ("First", "HC Davos", level))
            self.assertEqual(tuple(rows[1]), ("Taken", "SCL Tigers", "beginner"))

    def test_invalid_level_is_rejected(self):
        for level in ("rookie", "", None):
            with self.subTest(level=level), self.assertRaises(ValidationError):
                KnowledgeLevelUpdate(level=level)

    def test_guest_cannot_update_account_level(self):
        self.fan["registered"] = False
        with self.assertRaises(HTTPException) as caught:
            update_knowledge_level(KnowledgeLevelUpdate(level="expert"), self.fan, self.engine)
        self.assertEqual(caught.exception.status_code, 403)


if __name__ == "__main__":
    unittest.main()
