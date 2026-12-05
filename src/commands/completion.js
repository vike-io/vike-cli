// `vike-data completion bash|zsh|powershell`: a Tab-completion script, built from this version's own command tree, so it
// offers exactly its commands, subcommands and flags. One table, word path -> the words that may follow:
//   "_" -> top-level commands; "hl" -> hl's subcommands and flags; "hl oi-flow" -> that command's flags.
// Each script walks the words typed so far through the table and offers the last match's words.

const names = (c) => [c.name(), ...c.aliases()];
const flags = (c) => [...c.options.map((o) => o.long).filter(Boolean), '--help'];

export function completionTable(program) {
  const words = { _: [...program.commands.flatMap(names), '--help', '--version'] };
  for (const c of program.commands) {
    for (const n of names(c)) {
      words[n] = [...c.commands.flatMap(names), ...flags(c)];
      for (const s of c.commands) for (const sn of names(s)) words[`${n} ${sn}`] = flags(s);
    }
  }
  return words;
}

const sh = (s) => `'${s.replace(/'/g, "'\\''")}'`;
const ps = (s) => `'${s.replace(/'/g, "''")}'`;
const rows = (t, fmt) => Object.entries(t).map(([k, v]) => fmt(k, v.join(' '))).join('\n');

export function completionScript(shell, table) {
  if (shell === 'bash') {
    return `# vike-data completion for bash 4+. In ~/.bashrc:  eval "$(vike-data completion bash)"
declare -A _vike_data_words=(
${rows(table, (k, v) => `  [${sh(k)}]=${sh(v)}`)}
)
_vike_data() {
  local cur="\${COMP_WORDS[COMP_CWORD]}" key=_ next w
  for w in "\${COMP_WORDS[@]:1:COMP_CWORD-1}"; do
    [[ $w == -* ]] && continue
    if [[ $key == _ ]]; then next=$w; else next="$key $w"; fi
    [[ -n "\${_vike_data_words[$next]+x}" ]] || break
    key=$next
  done
  COMPREPLY=( $(compgen -W "\${_vike_data_words[$key]}" -- "$cur") )
}
complete -F _vike_data vike-data
`;
  }
  if (shell === 'zsh') {
    return `# vike-data completion for zsh. In ~/.zshrc:  eval "$(vike-data completion zsh)"
(( $+functions[compdef] )) || { autoload -Uz compinit && compinit }
typeset -gA _vike_data_words
_vike_data_words=(
${rows(table, (k, v) => `  ${sh(k)} ${sh(v)}`)}
)
_vike_data() {
  local key=_ next w
  for w in "\${(@)words[2,CURRENT-1]}"; do
    [[ $w == -* ]] && continue
    if [[ $key == _ ]]; then next=$w; else next="$key $w"; fi
    (( \${+_vike_data_words[$next]} )) || break
    key=$next
  done
  compadd -- \${=_vike_data_words[$key]}
}
compdef _vike_data vike-data
`;
  }
  if (shell === 'powershell') {
    return `# vike-data completion for PowerShell. In $PROFILE:  vike-data completion powershell | Out-String | Invoke-Expression
Register-ArgumentCompleter -Native -CommandName 'vike-data', 'vike-data.cmd', 'vike-data.ps1' -ScriptBlock {
  param($wordToComplete, $commandAst, $cursorPosition)
  $words = @{
${rows(table, (k, v) => `    ${ps(k)} = ${ps(v)}`)}
  }
  $typed = @($commandAst.CommandElements | Select-Object -Skip 1 | ForEach-Object { $_.ToString() })
  if ($wordToComplete -ne '' -and $typed.Count -gt 0) { $typed = @($typed | Select-Object -SkipLast 1) }
  $key = '_'
  foreach ($w in $typed) {
    if ($w.StartsWith('-')) { continue }
    $next = if ($key -eq '_') { $w } else { "$key $w" }
    if (-not $words.ContainsKey($next)) { break }
    $key = $next
  }
  $words[$key] -split ' ' | Where-Object { $_ -like "$wordToComplete*" } | ForEach-Object {
    [System.Management.Automation.CompletionResult]::new($_, $_, 'ParameterValue', $_)
  }
}
`;
  }
  throw new Error(`unknown shell ${JSON.stringify(shell)}: use bash, zsh or powershell`);
}

export function registerCompletion(program) {
  program
    .command('completion <shell>')
    .description('Print a Tab-completion script for bash, zsh or powershell (the comment on its first line says where it goes)')
    .action((shell) => {
      try {
        process.stdout.write(completionScript(shell, completionTable(program)));
      } catch (e) {
        console.error(`vike-data completion: ${e.message}`);
        process.exitCode = 1;
      }
    });
}
