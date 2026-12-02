# Test fixtures

`save-v1.json`: a valid stateVersion 1 save (night 2, in the van at the maze). Its `checksum` is SHA-256 of the canonical JSON of `state` (keys sorted, no whitespace, UTF-8). Keep this file forever: when the state version changes, the migration tests must still load it.
