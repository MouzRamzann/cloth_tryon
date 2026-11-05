// 3D mannequin review film: a pure function of t (teardown kit). Shared code in ../mannequin-shared.
// 'teardown-kit/*' is resolved by the teardown skill's build script, not by Node.
// eslint-disable-next-line import/no-unresolved
import { runSim } from 'teardown-kit/runtime.js';

import { runFilm } from '../mannequin-shared/sim.js';

runFilm(runSim);
