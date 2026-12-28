def main [before: string, after: string] {
    ^build/bpm diff --from $before --to $after --json
    | from json
    | get data.changes
    | where action == added
    | where {|row| $row.fact.kind in [grant via] and $row.fact.value != "[]" }
    | get fact
    | select route value evidence
}
