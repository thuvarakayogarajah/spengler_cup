"""Account isolation checks using synthetic, in-memory records only."""

import unittest

from fastapi import HTTPException
from sqlalchemy import create_engine, text

from backend.app.auth import personal_progress


class PersonalProgressTests(unittest.TestCase):
    def setUp(self):
        self.engine = create_engine("sqlite://")
        with self.engine.begin() as connection:
            connection.execute(
                text("CREATE TABLE rounds (round_id INTEGER, game_code TEXT, period INTEGER)")
            )
            connection.execute(
                text(
                    "CREATE TABLE answers "
                    "(round_id INTEGER, fan_id INTEGER, points INTEGER, answered_at TEXT)"
                )
            )
            # The total also counts daily tasks and scored predictions (fan_points).
            connection.execute(text("CREATE TABLE daily_tasks (fan_id INTEGER, points INTEGER)"))
            connection.execute(text("CREATE TABLE predictions (fan_id INTEGER, points INTEGER)"))
            connection.execute(text("INSERT INTO rounds VALUES (1, 'K1', 1), (2, 'K2', 2)"))
            connection.execute(
                text(
                    "INSERT INTO answers VALUES (1, 1, 10, '2026-01-01'), "
                    "(2, 1, 7, '2026-01-02'), (1, 2, 999, '2026-01-03')"
                )
            )

    def tearDown(self):
        self.engine.dispose()

    def test_only_current_fans_totals_and_moments_are_returned(self):
        progress = personal_progress({"fan_id": 1, "registered": True}, self.engine)
        self.assertEqual(progress["total_points"], 17)
        self.assertEqual(progress["answered_challenges"], 2)
        self.assertEqual([moment["round_id"] for moment in progress["moments"]], [2, 1])

    def test_new_account_has_real_zero_totals(self):
        self.assertEqual(
            personal_progress({"fan_id": 3, "registered": True}, self.engine),
            {"total_points": 0, "answered_challenges": 0, "moments": []},
        )

    def test_guest_cannot_access_personal_results(self):
        with self.assertRaises(HTTPException) as caught:
            personal_progress({"fan_id": 1, "registered": False}, self.engine)
        self.assertEqual(caught.exception.status_code, 403)
