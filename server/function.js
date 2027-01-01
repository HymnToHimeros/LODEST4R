// All there is on the server itself. It loads the rest from this repository, pinned to one exact state of it, so that nothing can change unnoticed.
import { jobs } from "https://raw.githubusercontent.com/HymnToHimeros/LODEST4R/COMMIT/server/built/jobs.js";

Deno.serve(jobs(Deno.env.toObject()));
