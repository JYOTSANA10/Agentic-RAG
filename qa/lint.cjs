const {ESLint}=require('eslint');
const parser=require('@typescript-eslint/parser');
const lint=new ESLint({overrideConfigFile:true,overrideConfig:[{
 files:['**/*.ts','**/*.tsx'],languageOptions:{parser,parserOptions:{ecmaFeatures:{jsx:true}}},
 rules:{'no-dupe-keys':'error','no-unreachable':'error','no-fallthrough':'error','no-self-assign':'error','no-dupe-else-if':'error','no-cond-assign':'error','no-constant-binary-expression':'error','no-async-promise-executor':'error','no-unsafe-finally':'error','no-sparse-arrays':'error','no-empty-pattern':'error','no-duplicate-case':'error'}
}]});
(async()=>{const files=await lint.lintFiles(['packages/*/src/**/*.{ts,tsx}']);
console.log((await lint.loadFormatter('stylish')).format(files));
console.log('Files linted',files.length);
if(files.some(f=>f.errorCount||f.warningCount))process.exitCode=1;
})();
