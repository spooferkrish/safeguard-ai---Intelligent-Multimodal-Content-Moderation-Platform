"""Local password prompts retry safely without disclosing entered credentials."""

import sys

import pytest
from auth_helpers import PASSWORD, account, authorize
from sqlalchemy.orm import Session

from app import cli
from app.core.security import verify_password
from app.models import User
from app.models.types import Role


@pytest.mark.parametrize(
    "invalid", ["short-secret", "x" * 129, " " * 15, "x" * 15 + "\0"]
)
def test_invalid_passphrase_retries_without_disclosing_input(
    monkeypatch, capsys, invalid
):
    entries = iter([invalid, PASSWORD, PASSWORD])
    monkeypatch.setattr(cli, "getpass", lambda _: next(entries))

    assert cli.prompt_passphrase() == PASSWORD

    captured = capsys.readouterr()
    assert "Use 15-128 characters" in captured.err
    assert invalid not in captured.out + captured.err
    assert PASSWORD not in captured.out + captured.err


def test_confirmation_mismatch_retries_without_disclosing_input(monkeypatch, capsys):
    other = "A different private test passphrase."
    entries = iter([PASSWORD, other, PASSWORD, PASSWORD])
    monkeypatch.setattr(cli, "getpass", lambda _: next(entries))

    assert cli.prompt_passphrase() == PASSWORD

    captured = capsys.readouterr()
    assert "Passphrases do not match. Try again." in captured.err
    assert PASSWORD not in captured.out + captured.err
    assert other not in captured.out + captured.err


@pytest.mark.parametrize("failure", [EOFError, KeyboardInterrupt])
def test_passphrase_entry_can_be_cancelled(monkeypatch, capsys, failure):
    def cancel(_):
        raise failure

    monkeypatch.setattr(cli, "getpass", cancel)
    with pytest.raises(SystemExit) as result:
        cli.prompt_passphrase()
    assert result.value.code == 1
    assert "No changes made" in capsys.readouterr().err


def test_reset_command_retries_revokes_sessions_and_allows_new_login(
    monkeypatch, capsys, settings, database, client
):
    user_id = account(database, "administrator", Role.ADMIN)
    authorize(client, settings, database, user_id)
    replacement = "A replacement private test passphrase."
    entries = iter(["invalid-secret", replacement, replacement])
    monkeypatch.setattr(cli, "getpass", lambda _: next(entries))
    monkeypatch.setattr(cli, "Settings", lambda: settings)
    monkeypatch.setattr(
        sys, "argv", ["cli", "reset-password", "--username", "administrator"]
    )

    cli.main()

    captured = capsys.readouterr()
    assert "Passphrase reset and existing sessions revoked." in captured.out
    assert "invalid-secret" not in captured.out + captured.err
    assert replacement not in captured.out + captured.err
    with Session(database) as session:
        user = session.get(User, user_id)
        assert verify_password(replacement, user.password_hash)
        assert not verify_password(PASSWORD, user.password_hash)
    assert client.get("/api/v1/auth/me").status_code == 401
    assert (
        client.post(
            "/api/v1/auth/login",
            json={"email": "administrator@example.com", "password": replacement},
        ).status_code
        == 200
    )


def test_bootstrap_validation_does_not_disclose_passphrase(
    monkeypatch, capsys, settings, database
):
    entries = iter([PASSWORD, PASSWORD])
    monkeypatch.setattr(cli, "getpass", lambda _: next(entries))
    monkeypatch.setattr(cli, "Settings", lambda: settings)
    monkeypatch.setattr(
        sys,
        "argv",
        ["cli", "bootstrap-admin", "--username", "admin", "--email", "invalid"],
    )

    with pytest.raises(SystemExit) as result:
        cli.main()

    assert result.value.code == 2
    captured = capsys.readouterr()
    assert "Invalid account details" in captured.err
    assert PASSWORD not in captured.out + captured.err


def test_reset_account_validation_does_not_disclose_passphrase(
    monkeypatch, capsys, settings, database
):
    user_id = account(database, "administrator", Role.ADMIN)
    with Session(database) as session, session.begin():
        session.get(User, user_id).email = "invalid"
    entries = iter([PASSWORD, PASSWORD])
    monkeypatch.setattr(cli, "getpass", lambda _: next(entries))
    monkeypatch.setattr(cli, "Settings", lambda: settings)
    monkeypatch.setattr(
        sys, "argv", ["cli", "reset-password", "--username", "administrator"]
    )

    with pytest.raises(SystemExit) as result:
        cli.main()

    assert result.value.code == 2
    captured = capsys.readouterr()
    assert "Invalid account details" in captured.err
    assert PASSWORD not in captured.out + captured.err
