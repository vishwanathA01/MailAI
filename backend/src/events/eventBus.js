import { EventEmitter } from "node:events";
import { logger } from "../utils/logger.js";
import { track } from "../utils/activityTracker.js";

const emitter = new EventEmitter();
emitter.setMaxListeners(50);

/** In-process domain event bus. Handlers are async and isolated: one failing handler never breaks the emitter. */
export const eventBus = {
  publish(type, payload) {
    emitter.emit(type, payload);
  },
  subscribe(type, handler) {
    const wrapped = (payload) =>
      track(
        Promise.resolve()
          .then(() => handler(payload))
          .catch((err) => logger.error(`Event handler for ${type} failed: ${err.stack || err.message}`))
      );
    emitter.on(type, wrapped);
    return () => emitter.off(type, wrapped);
  },
  reset() {
    emitter.removeAllListeners();
  },
};
