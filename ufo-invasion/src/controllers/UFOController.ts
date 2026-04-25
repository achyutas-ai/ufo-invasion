import * as Cesium from 'cesium';

export interface UFOOptions {
  speed?: number;
  turnSpeed?: number;
  altitude?: number;
  initialPosition?: Cesium.Cartesian3;
  initialHeading?: number;
}

export class UFOController {
  private viewer: Cesium.Viewer;
  private entity: Cesium.Entity;

  // Configuration
  private altitudeOffset: number;

  // Physics State
  private velocity = { forward: 0, right: 0, up: 0 };
  private acceleration = 8.0; // Significant thrust increase
  private drag = 0.94; // Higher top speed limit
  private maxTilt = Math.PI / 6;

  // State
  private keys = { W: false, A: false, S: false, D: false, Q: false, E: false, ' ': false, SHIFT: false };
  private heading: number;
  private pitch = 0.0;
  private roll = 0.0;
  private spinAngle = 0.0;
  private currentCartographic: Cesium.Cartographic;

  // Particles
  private flameSystem?: Cesium.ParticleSystem;

  // Properties
  private removeTickListener?: () => void;

  // Bound methods
  private handleKeyDown: (event: KeyboardEvent) => void;
  private handleKeyUp: (event: KeyboardEvent) => void;
  private tickHandler: (clock: Cesium.Clock) => void;

  constructor(viewer: Cesium.Viewer, entity: Cesium.Entity, options: UFOOptions = {}) {
    this.viewer = viewer;
    this.entity = entity;

    this.altitudeOffset = options.altitude || 50.0;
    this.heading = options.initialHeading || 0.0;

    // Set initial position
    const startCartesian = options.initialPosition || Cesium.Cartesian3.fromDegrees(-117.16, 32.71, this.altitudeOffset);
    this.currentCartographic = Cesium.Cartographic.fromCartesian(startCartesian);

    // 1. Setup Responsive Position Property
    this.entity.position = new Cesium.CallbackProperty(() => {
      return Cesium.Cartesian3.fromRadians(
        this.currentCartographic.longitude,
        this.currentCartographic.latitude,
        this.currentCartographic.height
      );
    }, false) as unknown as Cesium.PositionProperty;

    // 2. Setup Responsive Orientation Property
    this.entity.orientation = new Cesium.CallbackProperty(() => this.getOrientation(), false);

    // Bind Contexts
    this.handleKeyDown = this.handleKey.bind(this, true);
    this.handleKeyUp = this.handleKey.bind(this, false);
    this.tickHandler = this.update.bind(this);

    // Initialize Particle System
    this.initParticles();
  }

  private initParticles() {
    this.flameSystem = new Cesium.ParticleSystem({
      image: '/textures/flame.png',
      startColor: Cesium.Color.ORANGE.withAlpha(0.8),
      endColor: Cesium.Color.RED.withAlpha(0.0),
      startScale: 1.0,
      endScale: 4.0,
      particleLife: 0.5,
      speed: 2.0,
      imageSize: new Cesium.Cartesian2(2.0, 2.0),
      emissionRate: 0.0, // Start off
      emitter: new Cesium.ConeEmitter(Cesium.Math.toRadians(30.0)),
      lifetime: 16.0,
      modelMatrix: Cesium.Matrix4.IDENTITY,
      emitterModelMatrix: Cesium.Matrix4.fromTranslation(new Cesium.Cartesian3(0.0, 0.0, -1.0))
    });
  }

  public mount() {
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    this.removeTickListener = this.viewer.clock.onTick.addEventListener(this.tickHandler);
    if (this.flameSystem) {
      this.viewer.scene.primitives.add(this.flameSystem);
    }
  }

  public unmount() {
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    if (this.removeTickListener) this.removeTickListener();
    if (this.flameSystem) {
      this.viewer.scene.primitives.remove(this.flameSystem);
    }
  }

  private handleKey(isDown: boolean, event: KeyboardEvent) {
    const key = event.key.toUpperCase();
    if (this.keys.hasOwnProperty(key)) {
      this.keys[key as keyof typeof this.keys] = isDown;
    }
  }

  private getOrientation(): Cesium.Quaternion | undefined {
    const position = Cesium.Cartesian3.fromRadians(
      this.currentCartographic.longitude,
      this.currentCartographic.latitude,
      this.currentCartographic.height
    );
    if (!position) return undefined;

    // Spin around the vertical axis + dynamic tilt
    const hpr = new Cesium.HeadingPitchRoll(this.heading + this.spinAngle, this.pitch, this.roll);
    return Cesium.Transforms.headingPitchRollQuaternion(position, hpr);
  }

  private checkCollision(ufoPosition: Cesium.Cartographic, viewer: Cesium.Viewer) {
    let terrainHeight = viewer.scene.globe.getHeight(ufoPosition);
    if (terrainHeight === undefined) terrainHeight = 0;

    // If we've dipped below terrain, trigger collision
    if (ufoPosition.height < terrainHeight + 2.0) {
      this.handleCollision(terrainHeight);
    }
  }

  private handleCollision(terrainHeight: number) {
    // Teleport back up safely
    this.currentCartographic.height = terrainHeight + this.altitudeOffset;
    // Kill downward velocity
    this.velocity.up = Math.max(0, this.velocity.up);
  }

  // Game Loop Tick function
  private update() {
    // 1. Sync heading with camera ("Move where I want to go")
    if (this.viewer.camera) {
      this.heading = this.viewer.camera.heading;
    }

    // 2. Spinning logic
    this.spinAngle += 0.05; // Continuous spin speed

    // 2. Apply Acceleration (Thrust)
    if (this.keys.W) this.velocity.forward += this.acceleration;
    if (this.keys.S) this.velocity.forward -= this.acceleration;

    // Support both A/D for strafing and Q/E
    if (this.keys.A || this.keys.Q) this.velocity.right -= this.acceleration;
    if (this.keys.D || this.keys.E) this.velocity.right += this.acceleration;

    if (this.keys[' ']) this.velocity.up += (this.acceleration * 0.8);
    if (this.keys.SHIFT) this.velocity.up -= (this.acceleration * 0.8);

    // 3. Apply Drag
    this.velocity.forward *= this.drag;
    this.velocity.right *= this.drag;
    this.velocity.up *= this.drag;

    // 4. Dynamic Tilt based on current velocity
    const estimatedMaxSpeed = this.acceleration / (1 - this.drag);
    this.pitch = -(this.velocity.forward / estimatedMaxSpeed) * this.maxTilt;
    this.roll = (this.velocity.right / estimatedMaxSpeed) * this.maxTilt;

    // 5. Calculate movement in local-space relative to camera heading
    if (Math.abs(this.velocity.forward) > 0.01 || Math.abs(this.velocity.right) > 0.01 || Math.abs(this.velocity.up) > 0.01) {
      const ellipsoid = Cesium.Ellipsoid.WGS84;
      const radius = ellipsoid.maximumRadius;

      // Calculate delta Lat/Lon
      // Forward component
      const dLatFwd = (this.velocity.forward * Math.cos(this.heading)) / radius;
      const dLonFwd = (this.velocity.forward * Math.sin(this.heading)) / (radius * Math.cos(this.currentCartographic.latitude));

      // Strafe component
      const rightHeading = this.heading + Math.PI / 2;
      const dLatRight = (this.velocity.right * Math.cos(rightHeading)) / radius;
      const dLonRight = (this.velocity.right * Math.sin(rightHeading)) / (radius * Math.cos(this.currentCartographic.latitude));

      this.currentCartographic.latitude += (dLatFwd + dLatRight);
      this.currentCartographic.longitude += (dLonFwd + dLonRight);
      this.currentCartographic.height += this.velocity.up;
    }

    // 7. Update Particle System
    if (this.flameSystem) {
      const position = Cesium.Cartesian3.fromRadians(
        this.currentCartographic.longitude,
        this.currentCartographic.latitude,
        this.currentCartographic.height
      );

      const hpr = new Cesium.HeadingPitchRoll(this.heading, this.pitch, this.roll);
      const orientation = Cesium.Transforms.headingPitchRollQuaternion(position, hpr);

      // Update the system's position/orientation to match the UFO
      this.flameSystem.modelMatrix = Cesium.Matrix4.fromRotationTranslation(
        Cesium.Matrix3.fromQuaternion(orientation),
        position
      );

      // Adjust emission rate based on speed
      const currentSpeed = Math.sqrt(this.velocity.forward ** 2 + this.velocity.right ** 2 + this.velocity.up ** 2);
      this.flameSystem.emissionRate = currentSpeed * 20.0;
    }

    // 8. Terrain Collision
    this.checkCollision(this.currentCartographic, this.viewer);
  }
}
