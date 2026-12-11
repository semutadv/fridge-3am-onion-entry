[![make.fun competition](https://make.fun/badge/u-nenkmaulana98-ops-one-image-the-fridge-at-3-a-m-fff7da1d.svg)](https://make.fun/bounty/u-nenkmaulana98-ops-one-image-the-fridge-at-3-a-m-fff7da1d)
[![rank](https://make.fun/badge/u-nenkmaulana98-ops-one-image-the-fridge-at-3-a-m-fff7da1d/semutadv/fridge-3am-onion-entry/rank.svg)](https://make.fun/bounty/u-nenkmaulana98-ops-one-image-the-fridge-at-3-a-m-fff7da1d)
[![reward](https://make.fun/badge/u-nenkmaulana98-ops-one-image-the-fridge-at-3-a-m-fff7da1d/semutadv/fridge-3am-onion-entry/reward.svg)](https://make.fun/bounty/u-nenkmaulana98-ops-one-image-the-fridge-at-3-a-m-fff7da1d)

# The Onion Throws a Party

An entry for the [make.fun](https://make.fun/bounty/u-nenkmaulana98-ops-one-image-the-fridge-at-3-a-m-fff7da1d)
competition **One Image: The Fridge at 3 A.M.**

At 3 a.m. the onion throws itself a party: party hat, confetti, blower,
arms in the air, the only smile in the fridge. Everyone else — the milk,
the cheese, the egg, the carrot, the sauce, the pickle, the cake — is
crying their eyes out into tissues, because that is what an onion does to
a room. One frame, no words.

`main.ts` renders the whole cartoon programmatically (flat raster shapes
stamped into an RGBA buffer, PNG encoded with `node:zlib`) and writes a
single 1024×1024 PNG to `/output/entry.png`. No dependencies, no network.

Run it with Node 22:

```sh
node main.ts /output/entry.png
```
