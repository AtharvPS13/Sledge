"""Export only the verified local transition. Never copy handler output into artifacts."""
import json
import re
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path


def frames(result, candidate, previous, now):
    expected = {"from": 1, "refusal": "ConditionalCheckFailed", "fence": "repairing",
                "to": 2, "survivors": 4, "rollback": "pending"}
    if json.dumps(result, sort_keys=True) != json.dumps(expected, sort_keys=True):
        raise ValueError("Unexpected replay result")
    if not all(re.fullmatch("[0-9a-f]{40}", ref) for ref in (candidate, previous)):
        raise ValueError("Invalid release commit")
    ist = now.astimezone(timezone(timedelta(hours=5, minutes=30)))
    return [
        "SLEDGE   /   SAM local + DynamoDB Local\r\nSynthetic identities   |   No hosted endpoint or chain transaction",
        f"SERVER ONLY   /   v{result['from']} active. A participant leaves during reservation.",
        f"FENCED        /   {result['fence']}. The former assignment cannot be used.",
        f"STALE WRITE   /   DynamoDB: {result['refusal']}. Reservation refused.",
        f"RECOVERED     /   v{result['to']} active. {result['survivors']} participants remain.",
        f"ROLLBACK      /   {previous[:7]} read the repair and a separate {result['rollback']} room.",
        f"Candidate {candidate}\r\n{now:%Y-%m-%d %H:%M UTC}   |   {ist:%Y-%m-%d %H:%M IST}",
    ]


if __name__ == "__main__":
    source, head, reader = sys.argv[1:]
    lines = frames(json.loads(Path(source).read_text()), head, reader, datetime.now(timezone.utc))
    path = Path(".aws-sam/replay")
    path.mkdir(exist_ok=True)
    transcript = "\n\n".join(lines).replace("\r", "") + "\n"
    (path / "sledge.txt").write_text(transcript)
    with (path / "sledge.cast").open("w") as out:
        print(json.dumps({"version": 2, "width": 84, "height": 20, "duration": 21}), file=out)
        for i, line in enumerate(lines):
            print(json.dumps([i * 3, "o", line + "\r\n\r\n"]), file=out)
        print(json.dumps([21, "o", "\r\n"]), file=out)
    print(transcript)
