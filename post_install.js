// The runtime-only installation omits webpack and the backtester tools.
if (process.env.npm_config_production === 'true' || process.env.NODE_ENV === 'production') {
  process.exit(0)
}

var shell = require('shelljs')

console.log('bundling WebApp components')
shell.exec('webpack -p')
console.log('installing genetic_backtester components')
shell.exec('(cd scripts/genetic_backtester/ && npm i)')
