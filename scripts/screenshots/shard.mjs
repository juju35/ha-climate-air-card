// SHARD=2/4: this process renders one capture in four, starting with the second (the Screenshots workflow runs one
// process per CPU). Without SHARD, every capture.
const [index, count] = (process.env.SHARD || "1/1").split("/").map(Number);
let turn = 0;

// To ask once per capture, in the same order in every process: whether it is this process's to render.
export const mine = () => turn++ % count === index - 1;
