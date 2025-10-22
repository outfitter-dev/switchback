/**
 * Simple confirmation prompt for CLI interactions
 */

/**
 * Prompt the user for confirmation
 *
 * @param message - The question to ask the user
 * @param defaultValue - Default value if user just presses enter (default: false)
 * @returns Promise resolving to true if user confirms, false otherwise
 */
export async function confirm(message: string, defaultValue = false): Promise<boolean> {
  const suffix = defaultValue ? '[Y/n]' : '[y/N]';
  const prompt = `${message} ${suffix}: `;

  // Write prompt to stderr to avoid polluting stdout
  process.stderr.write(prompt);

  // Read user input from stdin
  const reader = process.stdin;

  const canSetRawMode = typeof (reader as any).setRawMode === 'function';
  const canResume = typeof reader.resume === 'function';
  const canPause = typeof reader.pause === 'function';

  // Ensure stdin is in raw mode for single-character input
  if (reader.isTTY && canSetRawMode) {
    reader.setRawMode(true);
  }

  if (canResume) {
    reader.resume();
  }

  return new Promise<boolean>((resolve) => {
    const onData = (chunk: Buffer) => {
      const input = chunk.toString().trim().toLowerCase();

      // Restore terminal state
      if (reader.isTTY && canSetRawMode) {
        reader.setRawMode(false);
      }
      reader.off('data', onData);

      if (canPause) {
        reader.pause();
      }

      // Write newline for clean output
      process.stderr.write('\n');

      // Parse response
      if (input === '' || input === '\r' || input === '\n') {
        resolve(defaultValue);
      } else if (input === 'y' || input === 'yes') {
        resolve(true);
      } else if (input === 'n' || input === 'no') {
        resolve(false);
      } else {
        // Invalid input, use default
        resolve(defaultValue);
      }
    };

    reader.once('data', onData);
  });
}

/**
 * Prompt the user to confirm a dangerous operation
 *
 * Requires explicit 'yes' confirmation, not just 'y'
 *
 * @param message - The warning message
 * @returns Promise resolving to true if user types 'yes', false otherwise
 */
export async function confirmDangerous(message: string): Promise<boolean> {
  const prompt = `${message}\nType 'yes' to confirm: `;

  process.stderr.write(prompt);

  const reader = process.stdin;
  const canResume = typeof reader.resume === 'function';
  const canPause = typeof reader.pause === 'function';

  if (canResume) {
    reader.resume();
  }

  return new Promise<boolean>((resolve) => {
    const onData = (chunk: Buffer) => {
      const input = chunk.toString().trim().toLowerCase();
      reader.off('data', onData);
      if (canPause) {
        reader.pause();
      }

      process.stderr.write('\n');

      resolve(input === 'yes');
    };

    reader.once('data', onData);
  });
}
