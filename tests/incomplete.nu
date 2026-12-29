def main [export: string] {
    open ($export | path join packages.json)
    | get packages
    | where status != complete
    | select id name status reasons
}
