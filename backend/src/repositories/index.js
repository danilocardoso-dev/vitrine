const { getFirebaseContext } = require('../config/firebase');
const { createFirebaseRepository } = require('./firebaseRepo');
const { createLocalRepository } = require('./localRepo');

let cachedRepo = null;

function getRepository() {
  if (cachedRepo) return cachedRepo;

  const fbContext = getFirebaseContext();
  if (fbContext.enabled) {
    cachedRepo = createFirebaseRepository(fbContext);
  } else {
    cachedRepo = createLocalRepository();
  }
  return cachedRepo;
}

module.exports = {
  getRepository,
};
