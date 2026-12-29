// The bundled backing track of each song, made by tools/songs/render.sh.
import type { SongId } from "@fretwork/shared";
import knockin from "../../../assets/songs/knockin.m4a";
import standByMe from "../../../assets/songs/standByMe.m4a";
import wonderwall from "../../../assets/songs/wonderwall.m4a";

export const backingTracks: Record<SongId, number> = { wonderwall, knockin, standByMe };
