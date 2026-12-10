const { initializeApp } = require("firebase-admin/app");
const { getFirestore } = require("firebase-admin/firestore");
const { onSchedule } = require("firebase-functions/v2/scheduler");

initializeApp();

const CHAT_TTL_MS = 5 * 60 * 1000;
const PAGE_SIZE = 450;
const MAX_DELETES_PER_RUN = 4500;

exports.purgeExpiredChatMessages = onSchedule(
  {
    schedule: "every 1 minutes",
    timeZone: "UTC",
    region: "us-central1",
    timeoutSeconds: 300,
    memory: "256MiB",
    maxInstances: 1,
  },
  async () => {
    const db = getFirestore();
    const cutoff = Date.now() - CHAT_TTL_MS;
    const query = db
      .collectionGroup("messages")
      .where("createdAt", "<=", cutoff)
      .limit(PAGE_SIZE);

    let deleted = 0;
    while (deleted < MAX_DELETES_PER_RUN) {
      const snapshot = await query.get();
      if (snapshot.empty) break;

      const batch = db.batch();
      snapshot.docs.forEach((message) => batch.delete(message.ref));
      await batch.commit();
      deleted += snapshot.size;

      if (snapshot.size < PAGE_SIZE) break;
    }

    console.info("Expired chat messages permanently deleted", {
      deleted,
      cutoff,
      moreMayRemain: deleted >= MAX_DELETES_PER_RUN,
    });
  }
);
