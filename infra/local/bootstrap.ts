import { init, localStore, seed } from './store.ts';

const store = localStore();
try {
  await init(store);
  console.log('Loopback table ready');
  if (process.argv.includes('--seed')) {
    console.log(await seed(store) ? 'Fixture created' : 'Existing fixture preserved');
  }
} finally {
  store.client.destroy();
}
