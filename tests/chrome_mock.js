if (location.hostname === "127.0.0.1") {
  // Browser test adapter for headless builds without extension support.
  const event = () => ({
    addListener(f) {
      this.fire = f;
    },
  });
  const changed = event();
  function area(storage) {
    return {
      async get(q) {
        const data = JSON.parse(storage.getItem("db") || "{}");
        return { ...(typeof q === "object" ? q : {}), ...data };
      },
      async set(values) {
        storage.setItem(
          "db",
          JSON.stringify({ ...(await this.get()), ...values }),
        );
        changed.fire?.(
          Object.fromEntries(
            Object.entries(values).map(([key, newValue]) => [
              key,
              { newValue },
            ]),
          ),
          "local",
        );
      },
      async remove(key) {
        const data = await this.get();
        delete data[key];
        storage.setItem("db", JSON.stringify(data));
      },
    };
  }
  const msg = event();
  const chromeMock = {
    storage: {
      local: area(localStorage),
      session: area(sessionStorage),
      onChanged: changed,
    },
    runtime: {
      getURL: (name) => location.origin + "/" + name,
      onInstalled: event(),
      onMessage: msg,
      sendMessage: async (m) => {
        await ready;
        return new Promise((resolve) =>
          msg.fire(m, { tab: { id: 1 }, url: location.href }, resolve),
        );
      },
    },
    contextMenus: { onClicked: event() },
    tabs: {
      onUpdated: event(),
      query: async () => [{ url: "chrome://settings" }],
      get: async () => ({ url: "https://paypal-login.example.org/" }),
      update: async (id, { url }) => {
        location.href = url;
      },
    },
    action: {
      setBadgeText: async () => {},
      setBadgeBackgroundColor: async () => {},
    },
  };
  Object.assign((window.chrome ??= {}), chromeMock);
  const ready = import("/background.js");
  window.visit = async () => {
    await ready;
    chromeMock.tabs.onUpdated.fire(
      1,
      { status: "complete" },
      await chromeMock.tabs.get(),
    );
  };
}
