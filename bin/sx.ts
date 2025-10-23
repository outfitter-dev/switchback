#!/usr/bin/env bun
// @ts-nocheck

import { runCli } from '../src/cli/run';

runCli(Bun.argv.slice(2)).catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
