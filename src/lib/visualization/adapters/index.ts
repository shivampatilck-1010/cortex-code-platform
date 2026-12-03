/**
 * Cortex Universal Live Code Visualization Engine
 * Language Adapter Index & Auto-Registration
 */

import { registerAdapter } from '../registry';
import { pythonTracingAdapter } from './python-adapter';
import { javascriptTracingAdapter } from './javascript-adapter';
import { typescriptTracingAdapter } from './typescript-adapter';
import { cAdapter, cppAdapter } from './cpp-adapter';
import { sqlAdapter } from './sql-adapter';

// Auto-register verified adapters
registerAdapter(pythonTracingAdapter);
registerAdapter(javascriptTracingAdapter);
registerAdapter(typescriptTracingAdapter);
registerAdapter(cAdapter);
registerAdapter(cppAdapter);
registerAdapter(sqlAdapter);

export {
  pythonTracingAdapter,
  javascriptTracingAdapter,
  typescriptTracingAdapter,
  cAdapter,
  cppAdapter,
  sqlAdapter,
};
