.DEFAULT_GOAL := check
.PHONY: check catalog core react smoke

check: core react smoke

catalog:
	uv run --locked python scripts/validate_skills.py

core:
	bash scripts/check.sh

react:
	bash scripts/check-react.sh

smoke:
	bash scripts/smoke-install.sh
