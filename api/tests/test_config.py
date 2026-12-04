import os

from app.config import load_env, parse_env


def test_parses_plain_quoted_commented_and_export_lines():
    text = '# comment\n\nA=1\nB = "two words"\nexport C=\'x\'\nD=has=equals\nnot a line\n'
    assert parse_env(text) == {"A": "1", "B": "two words", "C": "x", "D": "has=equals"}


def test_strips_a_byte_order_mark_and_windows_line_endings(tmp_path, monkeypatch):
    monkeypatch.delenv("ZZ_TEST_KEY", raising=False)
    f = tmp_path / ".env"
    f.write_bytes("﻿ZZ_TEST_KEY=abc\r\n".encode("utf-8"))
    load_env([f])
    assert os.environ["ZZ_TEST_KEY"] == "abc"


def test_real_environment_wins_over_the_file(tmp_path, monkeypatch):
    monkeypatch.setenv("ZZ_TEST_KEY", "from-env")
    f = tmp_path / ".env"
    f.write_text("ZZ_TEST_KEY=from-file\n")
    load_env([f])
    assert os.environ["ZZ_TEST_KEY"] == "from-env"


def test_missing_file_is_fine(tmp_path):
    load_env([tmp_path / "nope.env"])
