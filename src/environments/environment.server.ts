// Local frontend against the backend on the server (`npm run start:server`).
// The API is called on the dev server's own address; proxy.server.mjs forwards it,
// together with /cover, to the server. So no server URL is needed here.
export const environment = {
  production: false,
  apiBasePath: '',
};
