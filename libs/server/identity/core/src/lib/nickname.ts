import { randomInt } from 'node:crypto';

const ADJECTIVES = `
  amber bold brave bright brisk calm candid cheerful clever cosmic cosy
  crisp curious daring eager early easy fancy fearless gentle golden happy
  honest humble jolly keen kind lively lucky mellow merry mighty misty
  modest nimble noble patient playful polite proud quick quiet rapid ready
  royal sharp shiny silent silver sleepy smooth snowy solar steady sunny
  swift tidy tiny velvet vivid warm wise witty zesty
`
  .trim()
  .split(/\s+/);

const ANIMALS = `
  alpaca badger bear beaver bison bobcat camel caribou cheetah cobra
  condor cougar crane deer dingo dolphin eagle egret falcon ferret finch
  fox gazelle gecko giraffe hare hawk hedgehog heron ibex iguana jackal
  jaguar kestrel koala lemur leopard lion lynx magpie marmot marten
  meerkat moose narwhal ocelot osprey otter owl panda panther pelican
  penguin puffin quail rabbit raven robin seal sparrow tiger turtle walrus
  wolf
`
  .trim()
  .split(/\s+/);

const pick = (words: string[]) => words[randomInt(words.length)];

export function createNickname(): string {
  return `${pick(ADJECTIVES)}-${pick(ANIMALS)}-${randomInt(1000, 10_000)}`;
}
