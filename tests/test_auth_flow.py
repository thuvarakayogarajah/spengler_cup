"""Synthetic account-only tests; no match datasets or running databases are used."""

import unittest

from fastapi import HTTPException, Request, Response
from sqlalchemy import create_engine, text

from backend.app import auth


class AuthFlowTests(unittest.TestCase):
    def setUp(self):
        self.engine = create_engine("sqlite://")
        with self.engine.begin() as connection:
            connection.execute(
                text(
                    "CREATE TABLE fans (fan_id INTEGER PRIMARY KEY, nickname TEXT, "
                    "email_normalized TEXT, password_hash TEXT)"
                )
            )
            connection.execute(
                text("CREATE TABLE fan_sessions (fan_id INTEGER, token_hash TEXT, expires_at TEXT)")
            )
            connection.execute(
                text("INSERT INTO fans VALUES (1, 'TestFan', 'test@example.invalid', :hash)"),
                {"hash": auth.password_hash.hash("Synthetic-test-only-password")},
            )
            connection.execute(
                text("INSERT INTO fans VALUES (2, 'GoogleFan', 'google@example.invalid', NULL)")
            )
        auth.failed_logins = auth.FailedLogins(auth.LOGIN_WINDOW_SECONDS)
        self.request = Request({"type": "http", "client": ("127.0.0.1", 1), "headers": []})

    def tearDown(self):
        self.engine.dispose()

    def login(self, identifier="test@example.invalid", password="Synthetic-test-only-password"):
        response = Response()
        auth.login(
            auth.Credentials(email=identifier, password=password),
            self.request,
            response,
            self.engine,
        )
        return response

    def test_email_login_sets_httponly_session_cookie(self):
        response = self.login()
        self.assertIn("HttpOnly", response.headers["set-cookie"])
        with self.engine.connect() as connection:
            self.assertEqual(
                connection.execute(
                    text("SELECT COUNT(*) FROM fan_sessions WHERE fan_id = 1")
                ).scalar_one(),
                1,
            )

    def test_nickname_login_is_case_insensitive(self):
        self.assertIn("session_token", self.login("TESTFAN").headers["set-cookie"])

    def test_bad_password_and_unknown_or_google_account_return_401(self):
        for identifier in (
            "test@example.invalid",
            "missing@example.invalid",
            "google@example.invalid",
        ):
            with self.subTest(identifier=identifier), self.assertRaises(HTTPException) as caught:
                self.login(identifier, "wrong")
            self.assertEqual(caught.exception.status_code, 401)
            self.assertEqual(caught.exception.detail, "Wrong email, nickname or password")
