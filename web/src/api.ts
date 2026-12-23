// The only module that talks to the server. Its types mirror `src/serve/api.rs`.
//
// On a new revision (server-sent events), asks again for the open folder. At
// most one map request runs at a time, and stale responses are dropped.
export {};
