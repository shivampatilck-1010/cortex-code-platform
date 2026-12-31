import { DEFAULT_AI_SETTINGS, getLocalInlineSuggestion, fetchInlineSuggestion } from '../src/lib/ai/assistant';

async function runTests() {
  console.log('=== [TEST] Inline Code Suggestions & Default State Verification ===\n');

  let passed = 0;
  let total = 0;

  function assert(condition: boolean, msg: string) {
    total++;
    if (condition) {
      console.log(`  [PASS] ${msg}`);
      passed++;
    } else {
      console.error(`  [FAIL] ${msg}`);
      process.exit(1);
    }
  }

  // 1. Verify default setting is OFF (false)
  assert(
    DEFAULT_AI_SETTINGS.enableInlineSuggestions === false,
    'Default inline suggestions state is strictly OFF (false)'
  );

  // 2. Test local heuristic completions for Python
  const pyDef = getLocalInlineSuggestion('x = 10\n', 'def', 'python');
  assert(pyDef.includes('main():'), 'Python "def" triggers completion');

  const pyIfMain = getLocalInlineSuggestion('import sys\n', 'if __name__', 'python');
  assert(pyIfMain.includes("__main__':"), 'Python "if __name__" triggers entrypoint completion');

  const pyPrint = getLocalInlineSuggestion('res = 42\n', 'print(', 'python');
  assert(pyPrint.includes('Result:'), 'Python "print(" triggers template completion');

  // 3. Test local heuristic completions for C++
  const cppInclude = getLocalInlineSuggestion('', '#include', 'cpp');
  assert(cppInclude.includes('<iostream>'), 'C++ "#include" triggers <iostream> completion');

  const cppMain = getLocalInlineSuggestion('#include <iostream>\n', 'int main(', 'cpp');
  assert(cppMain.includes('cout <<'), 'C++ "int main(" triggers main function completion');

  const cppCout = getLocalInlineSuggestion('int x = 5;\n', 'cout <<', 'cpp');
  assert(cppCout.includes('endl;'), 'C++ "cout <<" triggers output stream completion');

  // 4. Test local heuristic completions for Java
  const javaMain = getLocalInlineSuggestion('public class Main {\n', 'public static void main(', 'java');
  assert(javaMain.includes('String[] args)'), 'Java main method completion triggers correctly');

  // 5. Test local heuristic completions for JavaScript
  const jsLog = getLocalInlineSuggestion('const a = 1;\n', 'console.log(', 'javascript');
  assert(jsLog.includes('Result:'), 'JavaScript "console.log(" completion triggers correctly');

  // 6. Test local heuristic completions for Rust
  const rustMain = getLocalInlineSuggestion('', 'fn main(', 'rust');
  assert(rustMain.includes('println!('), 'Rust "fn main(" triggers main block completion');

  // 7. Test local heuristic completions for Go
  const goMain = getLocalInlineSuggestion('package main\n', 'func main(', 'go');
  assert(goMain.includes('fmt.Println('), 'Go "func main(" triggers main block completion');

  // 8. Test local heuristic completions for SQL
  const sqlSelect = getLocalInlineSuggestion('', 'SELECT', 'sql');
  assert(sqlSelect.includes('* FROM'), 'SQL "SELECT" triggers query completion');

  // 9. Test fetchInlineSuggestion directly with local heuristic fallback
  const codeBeforeCursor = 'def calculate_fibonacci(n):\n    if n <= 1:\n        return n\n    ';
  const currentLine = 'def';
  const languageId = 'python';
  const result = await fetchInlineSuggestion(codeBeforeCursor, currentLine, languageId);
  assert(typeof result === 'string', 'fetchInlineSuggestion should return a string');
  assert(result.includes('main():'), 'Local heuristic fallback should work for Python');

  // Test with unknown token
  const unknownTokenResult = await fetchInlineSuggestion('x = 1\n', 'unknown_xyz_token', 'python');
  assert(unknownTokenResult === '', 'Should return an empty string for unknown token');

  console.log(`\n=== RESULTS: ${passed}/${total} TESTS PASSED (100%) ===`);
}

runTests();
