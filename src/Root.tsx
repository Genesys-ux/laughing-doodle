import { Composition } from "remotion";
import { ShortCompositions } from "./Composition";
import { FinalShortOrbit3D } from "./FinalShortOrbit3D";
import { FinalShortOneTake } from "./FinalShortOneTake";
import { FinalShortUnified } from "./FinalShortUnified";
import { MainShort60sWithHook } from "./hook_v1/MainShort60sWithHook";

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition
        id="FinalShortOrbit3D"
        component={FinalShortOrbit3D}
        durationInFrames={2070}
        fps={30}
        width={1080}
        height={1920}
      />
      <Composition
        id="FinalShortOneTake"
        component={FinalShortOneTake}
        durationInFrames={2070}
        fps={30}
        width={1080}
        height={1920}
      />
      <Composition
        id="FinalShortUnified"
        component={FinalShortUnified}
        durationInFrames={2070}
        fps={30}
        width={1080}
        height={1920}
      />
      <ShortCompositions />
      <Composition
        id="MainShort60sWithHook"
        component={MainShort60sWithHook}
        durationInFrames={1980}
        fps={30}
        width={1080}
        height={1920}
      />
    </>
  );
};
