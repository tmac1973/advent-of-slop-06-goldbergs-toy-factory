import * as THREE from 'three';
import { sampleTrack } from './track';

export type CameraMode = 'cuckoo' | 'rolling' | 'bell_celebrate' | 'elevator';

export class ThirdPersonCamera {
  public readonly camera: THREE.PerspectiveCamera;
  private currentPos = new THREE.Vector3(12.2, 26.8, 3.5);
  private currentLook = new THREE.Vector3(6.2, 25.4, 0.0);
  private shakeTrauma = 0;

  // Reusable scratch vectors
  private desiredPos = new THREE.Vector3();
  private desiredLook = new THREE.Vector3();
  private upVec = new THREE.Vector3(0, 1, 0);

  constructor(aspect: number) {
    this.camera = new THREE.PerspectiveCamera(46, aspect, 0.15, 110);
    this.camera.position.copy(this.currentPos);
    this.camera.lookAt(this.currentLook);
  }

  public resize(aspect: number): void {
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
  }

  public addShake(amount: number): void {
    this.shakeTrauma = Math.min(1, this.shakeTrauma + amount);
  }

  public update(
    dt: number,
    time: number,
    mode: CameraMode,
    targetPos: THREE.Vector3,
    trackS: number,
    elevatorProgress: number,
  ): void {
    const sample = sampleTrack(trackS);
    const radialHoriz = new THREE.Vector3(sample.radialOut.x, 0, sample.radialOut.z).normalize();
    const tangHoriz = new THREE.Vector3(sample.tangent.x, 0, sample.tangent.z).normalize();

    let posLerp = 3.8;
    let lookLerp = 6.0;

    if (mode === 'cuckoo') {
      // Hero framing of the full backlit Roman-numeral clock face, Cuckoo Chalet & waiting toy core
      this.desiredPos
        .copy(targetPos)
        .addScaledVector(radialHoriz, 7.6)
        .addScaledVector(tangHoriz, 2.2)
        .addScaledVector(this.upVec, 2.25);
      this.desiredLook
        .copy(targetPos)
        .addScaledVector(radialHoriz, -1.0)
        .addScaledVector(this.upVec, 1.55);
      posLerp = 2.6;
      lookLerp = 4.5;
    } else if (mode === 'rolling') {
      // Stage-tailored 3rd-person chase offsets — looking subtly inward toward the brass tower core
      // so the toy sits near left-center while spinning gears, steam, and tracks fill the composition!
      let outDist = 4.1;
      let backDist = 4.9;
      let height = 2.15;
      let lookAhead = 2.0;
      let lookInward = 1.75;

      if (trackS >= 0.11 && trackS < 0.27) {
        // Domino Balcony — frame the rolling toy + entire copper domino cascade + brass gears
        outDist = 4.7;
        backDist = 5.4;
        height = 2.65;
        lookAhead = 3.2;
        lookInward = 1.9;
      } else if (trackS >= 0.27 && trackS < 0.45) {
        // Xylophone Spiral — sweeping musical chase across glowing brass bars
        outDist = 4.2;
        backDist = 4.5;
        height = 2.2;
        lookAhead = 2.2;
        lookInward = 1.85;
      } else if (trackS >= 0.45 && trackS < 0.55) {
        // Alchemical Enamel Cauldron — dramatic lower 3/4 showcase
        outDist = 4.6;
        backDist = 4.1;
        height = 1.75;
        lookAhead = 1.4;
        lookInward = 1.7;
      } else if (trackS >= 0.55 && trackS < 0.725) {
        // Plinko Cog Gallery — elevated 3/4 pinball view looking across the brass cogs & tower
        outDist = 5.4;
        backDist = 4.4;
        height = 3.25;
        lookAhead = 2.2;
        lookInward = 2.1;
      } else if (trackS >= 0.725 && trackS < 0.89) {
        // Steam-Press Assembly Tunnel — hero close-up of pistons stamping goggles, top hat & key
        outDist = 4.3;
        backDist = 4.2;
        height = 1.85;
        lookAhead = 1.6;
        lookInward = 1.6;
      } else if (trackS >= 0.89) {
        // Final Swoop toward the Grand Bronze Bell
        outDist = 5.0;
        backDist = 4.8;
        height = 1.85;
        lookAhead = 2.5;
        lookInward = 1.8;
      }

      this.desiredPos
        .copy(targetPos)
        .addScaledVector(radialHoriz, outDist)
        .addScaledVector(tangHoriz, -backDist)
        .addScaledVector(this.upVec, height);

      this.desiredLook
        .copy(targetPos)
        .addScaledVector(sample.tangent, lookAhead)
        .addScaledVector(radialHoriz, -lookInward)
        .addScaledVector(this.upVec, 0.05);

      posLerp = 4.0;
      lookLerp = 6.5;
    } else if (mode === 'bell_celebrate') {
      // Dramatic low hero framing of the swinging bronze bell & glowing foundry delivery turntable
      const bellSample = sampleTrack(0.985);
      const bRad = new THREE.Vector3(bellSample.radialOut.x, 0, bellSample.radialOut.z).normalize();
      const bTan = new THREE.Vector3(bellSample.tangent.x, 0, bellSample.tangent.z).normalize();

      this.desiredPos
        .copy(bellSample.pos)
        .addScaledVector(bRad, 6.8)
        .addScaledVector(bTan, -3.4)
        .addScaledVector(this.upVec, 1.8);
      this.desiredLook.copy(targetPos).lerp(bellSample.pos, 0.35);
      this.desiredLook.y += 0.65;
      posLerp = 2.6;
      lookLerp = 4.2;
    } else {
      // Vertical Counterweight Hoist Ascent — majestic architectural reveal of the whole tower!
      const swell = Math.sin(elevatorProgress * Math.PI); // Peaks midway up
      const outDist = 6.4 + swell * 5.8;
      const sideAngle = -0.05 * Math.PI + 0.36 + swell * 0.25;
      const rad = new THREE.Vector3(Math.cos(sideAngle), 0, Math.sin(sideAngle));

      this.desiredPos
        .set(targetPos.x, targetPos.y + 1.4, targetPos.z)
        .addScaledVector(rad, outDist);
      // Look subtly inward toward the spinning gears and ascending lit elevator cage
      this.desiredLook.set(
        THREE.MathUtils.lerp(targetPos.x, 2.2, swell * 0.55),
        targetPos.y + 0.6,
        THREE.MathUtils.lerp(targetPos.z, 0, swell * 0.55),
      );
      posLerp = 2.8;
      lookLerp = 4.8;
    }

    // Gentle organic breathing sway so the camera feels alive like a steady gimbal rig
    this.desiredPos.y += Math.sin(time * 1.1) * 0.1;

    // Keep camera comfortably inside the Victorian masonry clocktower chamber (radius 26)
    const horizDist = Math.hypot(this.desiredPos.x, this.desiredPos.z);
    if (horizDist > 21.5) {
      const clampScale = 21.5 / horizDist;
      this.desiredPos.x *= clampScale;
      this.desiredPos.z *= clampScale;
    }
    this.desiredPos.y = Math.max(1.4, this.desiredPos.y);

    // Frame-rate independent exponential smoothing
    const pAlpha = 1 - Math.exp(-posLerp * dt);
    const lAlpha = 1 - Math.exp(-lookLerp * dt);
    this.currentPos.lerp(this.desiredPos, pAlpha);
    this.currentLook.lerp(this.desiredLook, lAlpha);

    // Apply decaying trauma micro-shake on heavy mechanical impacts
    this.camera.position.copy(this.currentPos);
    if (this.shakeTrauma > 0.001) {
      const mag = this.shakeTrauma * this.shakeTrauma * 0.34;
      this.camera.position.x += Math.sin(time * 57) * mag;
      this.camera.position.y += Math.cos(time * 63) * mag;
      this.camera.position.z += Math.sin(time * 49) * mag * 0.7;
      this.shakeTrauma = Math.max(0, this.shakeTrauma - dt * 2.2);
    }

    this.camera.lookAt(this.currentLook);
  }
}
