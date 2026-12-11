import pytest

from app.core.config import Settings


def test_file_secrets_use_native_settings_validation_and_env_priority(
    tmp_path, monkeypatch
):
    (tmp_path / "JWT_SECRET").write_text("file-only-test-secret-with-at-least-32-bytes")
    (tmp_path / "AZURE_CONTENT_SAFETY_KEY").write_text("file-test-key")
    monkeypatch.setenv("SECRETS_DIRECTORY", str(tmp_path))
    settings = Settings(_env_file=None)
    assert settings.jwt_secret.get_secret_value().startswith("file-only-test")
    assert settings.azure_content_safety_key.get_secret_value() == "file-test-key"
    assert "file-test-key" not in repr(settings)
    monkeypatch.setenv("AZURE_CONTENT_SAFETY_KEY", "environment-test-key")
    assert (
        Settings(_env_file=None).azure_content_safety_key.get_secret_value()
        == "environment-test-key"
    )
    monkeypatch.delenv("AZURE_CONTENT_SAFETY_KEY")
    assert Settings(_env_file=None, _secrets_dir=[]).azure_content_safety_key is None


def test_missing_secret_directory_fails_without_exposing_path(tmp_path, monkeypatch):
    monkeypatch.setenv("SECRETS_DIRECTORY", str(tmp_path / "private-location"))
    with pytest.raises(ValueError, match="secrets directory is unavailable") as error:
        Settings(_env_file=None)
    assert "private-location" not in str(error.value)
