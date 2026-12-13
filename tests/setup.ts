import '@testing-library/jest-dom/vitest';
import 'fake-indexeddb/auto';
import { Blob as NodeBlob } from 'node:buffer';

// jsdom's Blob can't be structured-cloned, so fake-indexeddb would store it as a plain object.
// Real browsers handle this fine; in tests we use Node's Blob, which clones correctly.
globalThis.Blob = NodeBlob as unknown as typeof Blob;
