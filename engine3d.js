/**
 * V8 Engine 3D Model - Three.js ES Module
 * 高度真实的V8发动机3D模型，包含所有关键部件和动画
 */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

class V8Engine3D {
    constructor(canvas) {
        this.canvas = canvas;
        this.scene = null;
        this.camera = null;
        this.renderer = null;
        this.controls = null;
        this.clock = new THREE.Clock();

        // Engine state
        this.rpm = 800;
        this.crankAngle = 0;
        this.isPlaying = true;
        this.explodeAmount = 0;
        this.isExploded = false;
        this.isXray = false;

        // Engine parts groups
        this.parts = {
            block: null,
            pistons: [],
            connectingRods: [],
            crankshaft: null,
            valves: [],
            sparkPlugs: [],
            camshafts: [],
            intakeManifold: null,
            exhaustManifold: null,
            oilPan: null,
            timingChain: null,
        };

        // All meshes for raycasting
        this.allMeshes = [];
        this.partNames = new Map();

        // V8 Configuration
        this.vAngle = Math.PI / 2; // 90 degrees
        this.cylinderSpacing = 1.8;
        this.bore = 0.8;
        this.stroke = 0.85;
        this.conRodLength = 1.6;
        this.numCylinders = 8;

        // Firing order: 1-8-4-3-6-5-7-2 (common V8 firing order)
        this.firingOrder = [0, 7, 3, 2, 5, 4, 6, 1];
        // Crank pin angles for V8 with cross-plane crankshaft
        this.crankAngles = [0, Math.PI * 0.5, Math.PI * 1.5, Math.PI, Math.PI, Math.PI * 1.5, Math.PI * 0.5, 0];

        // Materials
        this.materials = {};

        // Animation
        this.animationFrame = null;

        // Raycasting
        this.raycaster = new THREE.Raycaster();
        this.mouse = new THREE.Vector2();
        this.hoveredPart = null;
        this.selectedPart = null;

        // FPS tracking
        this.fpsFrames = 0;
        this.fpsTime = 0;
        this.currentFps = 60;

        // Visibility
        this.visibility = {
            block: true,
            pistons: true,
            crankshaft: true,
            valves: true,
            sparkplugs: true,
            camshafts: true,
        };

        // Explode state storage for exhaust manifold
        this._exhaustInitialized = false;
        this._exhaustChildPositions = [];

        this.init();
    }

    init() {
        this.createScene();
        this.createMaterials();
        this.buildEngine();
        this.setupLights();
        this.setupControls();
        this.setupEventListeners();
        this.animate();
    }

    createScene() {
        // Scene
        this.scene = new THREE.Scene();
        this.scene.background = new THREE.Color(0x0a0e1a);
        this.scene.fog = new THREE.FogExp2(0x0a0e1a, 0.012);

        // Camera
        this.camera = new THREE.PerspectiveCamera(
            45,
            window.innerWidth / window.innerHeight,
            0.1,
            1000
        );
        this.camera.position.set(8, 6, 10);
        this.camera.lookAt(0, 0, 0);

        // Renderer
        this.renderer = new THREE.WebGLRenderer({
            canvas: this.canvas,
            antialias: true,
            alpha: true,
        });
        this.renderer.setSize(window.innerWidth, window.innerHeight);
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        this.renderer.shadowMap.enabled = true;
        this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
        this.renderer.toneMappingExposure = 1.2;

        // Ground plane grid
        const gridHelper = new THREE.GridHelper(30, 30, 0x1a2744, 0x111827);
        gridHelper.position.y = -5;
        this.scene.add(gridHelper);

        // Ground reflection plane
        const groundGeo = new THREE.PlaneGeometry(40, 40);
        const groundMat = new THREE.MeshStandardMaterial({
            color: 0x0a0e1a,
            roughness: 0.8,
            metalness: 0.2,
            transparent: true,
            opacity: 0.5,
        });
        const ground = new THREE.Mesh(groundGeo, groundMat);
        ground.rotation.x = -Math.PI / 2;
        ground.position.y = -5;
        ground.receiveShadow = true;
        this.scene.add(ground);
    }

    createMaterials() {
        // Engine Block - Cast Iron/Aluminum
        this.materials.block = new THREE.MeshStandardMaterial({
            color: 0x5a6577,
            roughness: 0.6,
            metalness: 0.7,
        });

        // Block transparent for x-ray
        this.materials.blockXray = new THREE.MeshStandardMaterial({
            color: 0x5a6577,
            roughness: 0.6,
            metalness: 0.3,
            transparent: true,
            opacity: 0.15,
            side: THREE.DoubleSide,
        });

        // Cylinder head
        this.materials.head = new THREE.MeshStandardMaterial({
            color: 0x7a8599,
            roughness: 0.5,
            metalness: 0.6,
        });

        // Piston - Aluminum alloy
        this.materials.piston = new THREE.MeshStandardMaterial({
            color: 0xb8c4d4,
            roughness: 0.3,
            metalness: 0.8,
        });

        // Connecting Rod - Forged Steel
        this.materials.conRod = new THREE.MeshStandardMaterial({
            color: 0x8899aa,
            roughness: 0.4,
            metalness: 0.9,
        });

        // Crankshaft - Forged Steel
        this.materials.crankshaft = new THREE.MeshStandardMaterial({
            color: 0x999faa,
            roughness: 0.3,
            metalness: 0.95,
        });

        // Valve - Stainless Steel
        this.materials.intakeValve = new THREE.MeshStandardMaterial({
            color: 0x6da8d4,
            roughness: 0.25,
            metalness: 0.9,
        });

        this.materials.exhaustValve = new THREE.MeshStandardMaterial({
            color: 0xd46d6d,
            roughness: 0.25,
            metalness: 0.9,
        });

        // Spark Plug
        this.materials.sparkPlug = new THREE.MeshStandardMaterial({
            color: 0xe8e0d0,
            roughness: 0.5,
            metalness: 0.6,
        });

        this.materials.sparkPlugCeramic = new THREE.MeshStandardMaterial({
            color: 0xf5f0e8,
            roughness: 0.8,
            metalness: 0.0,
        });

        // Camshaft
        this.materials.camshaft = new THREE.MeshStandardMaterial({
            color: 0x7a8590,
            roughness: 0.35,
            metalness: 0.85,
        });

        // Intake Manifold
        this.materials.intake = new THREE.MeshStandardMaterial({
            color: 0x4488bb,
            roughness: 0.5,
            metalness: 0.4,
        });

        // Exhaust Manifold
        this.materials.exhaust = new THREE.MeshStandardMaterial({
            color: 0xaa5533,
            roughness: 0.6,
            metalness: 0.7,
        });

        // Oil Pan
        this.materials.oilPan = new THREE.MeshStandardMaterial({
            color: 0x3a3a3a,
            roughness: 0.7,
            metalness: 0.5,
        });

        // Spark/Fire glow
        this.materials.fire = new THREE.MeshBasicMaterial({
            color: 0xff6633,
            transparent: true,
            opacity: 0.0,
        });

        // Timing chain/belt
        this.materials.timing = new THREE.MeshStandardMaterial({
            color: 0x2a2a2a,
            roughness: 0.9,
            metalness: 0.1,
        });

        // Piston ring
        this.materials.pistonRing = new THREE.MeshStandardMaterial({
            color: 0x444444,
            roughness: 0.3,
            metalness: 0.9,
        });

        // Gasket
        this.materials.gasket = new THREE.MeshStandardMaterial({
            color: 0x556677,
            roughness: 0.8,
            metalness: 0.1,
        });
    }

    buildEngine() {
        this.buildEngineBlock();
        this.buildCrankshaft();
        this.buildPistonsAndRods();
        this.buildValves();
        this.buildSparkPlugs();
        this.buildCamshafts();
        this.buildIntakeManifold();
        this.buildExhaustManifold();
        this.buildOilPan();
        this.buildTimingSystem();
        this.buildAccessories();
    }

    buildEngineBlock() {
        const blockGroup = new THREE.Group();
        blockGroup.name = 'engineBlock';

        const blockDepth = this.cylinderSpacing * 4 + 1.5;

        // Left bank
        const leftBankGeo = new THREE.BoxGeometry(1.8, 4.0, blockDepth);
        const leftBank = new THREE.Mesh(leftBankGeo, this.materials.block.clone());
        leftBank.position.set(-0.8, 0, 0);
        leftBank.rotation.z = this.vAngle / 2;
        leftBank.castShadow = true;
        leftBank.receiveShadow = true;
        this.registerPart(leftBank, '左缸列', '包含4个气缸的左侧缸体，由铸铝合金制成，内部加工有精密的气缸孔。');
        blockGroup.add(leftBank);

        // Right bank
        const rightBankGeo = new THREE.BoxGeometry(1.8, 4.0, blockDepth);
        const rightBank = new THREE.Mesh(rightBankGeo, this.materials.block.clone());
        rightBank.position.set(0.8, 0, 0);
        rightBank.rotation.z = -this.vAngle / 2;
        rightBank.castShadow = true;
        rightBank.receiveShadow = true;
        this.registerPart(rightBank, '右缸列', '包含4个气缸的右侧缸体，与左缸列呈90°V形夹角。');
        blockGroup.add(rightBank);

        // Valley/center section
        const valleyGeo = new THREE.BoxGeometry(2.4, 1.5, blockDepth);
        const valley = new THREE.Mesh(valleyGeo, this.materials.block.clone());
        valley.position.set(0, -0.8, 0);
        valley.castShadow = true;
        this.registerPart(valley, '缸体谷部', 'V型缸体中央连接区域，内部包含油道和水道。');
        blockGroup.add(valley);

        // Cylinder head covers (left)
        const headCoverGeo = new THREE.BoxGeometry(1.6, 0.5, blockDepth - 0.4);
        const leftHeadCover = new THREE.Mesh(headCoverGeo, this.materials.head.clone());
        leftHeadCover.position.set(-1.8, 1.6, 0);
        leftHeadCover.rotation.z = this.vAngle / 2;
        leftHeadCover.castShadow = true;
        this.registerPart(leftHeadCover, '左气门室盖', '密封左侧凸轮轴和气门机构的罩壳。');
        blockGroup.add(leftHeadCover);

        // Cylinder head covers (right)
        const rightHeadCover = new THREE.Mesh(headCoverGeo.clone(), this.materials.head.clone());
        rightHeadCover.position.set(1.8, 1.6, 0);
        rightHeadCover.rotation.z = -this.vAngle / 2;
        rightHeadCover.castShadow = true;
        this.registerPart(rightHeadCover, '右气门室盖', '密封右侧凸轮轴和气门机构的罩壳。');
        blockGroup.add(rightHeadCover);

        // Cylinder bores on each bank
        for (let i = 0; i < 4; i++) {
            const zPos = (i - 1.5) * this.cylinderSpacing;

            // Left bank cylinder bore ring
            const boreLGeo = new THREE.CylinderGeometry(this.bore / 2 + 0.05, this.bore / 2 + 0.05, 0.15, 24);
            const boreL = new THREE.Mesh(boreLGeo, this.materials.gasket);
            const lAngle = this.vAngle / 2;
            boreL.position.set(
                -0.8 - Math.sin(lAngle) * 2.0,
                Math.cos(lAngle) * 2.0,
                zPos
            );
            boreL.rotation.z = lAngle;
            blockGroup.add(boreL);

            // Right bank cylinder bore ring
            const boreR = new THREE.Mesh(boreLGeo.clone(), this.materials.gasket);
            const rAngle = -this.vAngle / 2;
            boreR.position.set(
                0.8 - Math.sin(rAngle) * 2.0,
                Math.cos(rAngle) * 2.0,
                zPos
            );
            boreR.rotation.z = rAngle;
            blockGroup.add(boreR);
        }

        // Bolt details
        const boltGeo = new THREE.CylinderGeometry(0.06, 0.06, 0.1, 6);
        const boltMat = new THREE.MeshStandardMaterial({ color: 0x444444, metalness: 0.9, roughness: 0.3 });
        for (let i = 0; i < 5; i++) {
            const zPos = (i - 2) * (blockDepth / 5);
            [-0.6, 0.6].forEach(xOff => {
                const bolt = new THREE.Mesh(boltGeo, boltMat);
                const lAngle = this.vAngle / 2;
                bolt.position.set(
                    (-0.8 + xOff * 0.5) - Math.sin(lAngle) * 2.1,
                    Math.cos(lAngle) * 2.1,
                    zPos
                );
                bolt.rotation.z = lAngle;
                blockGroup.add(bolt);

                const boltR = new THREE.Mesh(boltGeo, boltMat);
                const rAngle = -this.vAngle / 2;
                boltR.position.set(
                    (0.8 + xOff * 0.5) - Math.sin(rAngle) * 2.1,
                    Math.cos(rAngle) * 2.1,
                    zPos
                );
                boltR.rotation.z = rAngle;
                blockGroup.add(boltR);
            });
        }

        this.parts.block = blockGroup;
        this.scene.add(blockGroup);
    }

    buildCrankshaft() {
        const crankGroup = new THREE.Group();
        crankGroup.name = 'crankshaft';

        const mainJournalRadius = 0.25;
        const crankPinRadius = 0.2;
        const crankPinOffset = this.stroke / 2;

        // Cross-plane V8 crankshaft angles: 0, 90, 270, 180 degrees
        const crankPinPhases = [0, Math.PI / 2, Math.PI * 1.5, Math.PI];

        // Main bearing journals
        for (let i = 0; i < 5; i++) {
            const zPos = (i - 2) * this.cylinderSpacing;
            const journalGeo = new THREE.CylinderGeometry(mainJournalRadius, mainJournalRadius, 0.6, 20);
            const journal = new THREE.Mesh(journalGeo, this.materials.crankshaft);
            journal.rotation.x = Math.PI / 2;
            journal.position.set(0, -2.2, zPos);
            journal.castShadow = true;
            crankGroup.add(journal);
        }

        // Crank pins and webs
        for (let i = 0; i < 4; i++) {
            const zPos = (i - 1.5) * this.cylinderSpacing;
            const phase = crankPinPhases[i];

            // Crank pin
            const pinGeo = new THREE.CylinderGeometry(crankPinRadius, crankPinRadius, 1.0, 16);
            const pin = new THREE.Mesh(pinGeo, this.materials.crankshaft);
            pin.rotation.x = Math.PI / 2;
            pin.position.set(
                Math.sin(phase) * crankPinOffset,
                -2.2 + Math.cos(phase) * crankPinOffset,
                zPos
            );
            pin.userData.phase = phase;
            pin.userData.type = 'crankPin';
            crankGroup.add(pin);

            // Crank webs
            const webGeo = new THREE.BoxGeometry(0.15, 0.6, 0.5);
            const web1 = new THREE.Mesh(webGeo, this.materials.crankshaft);
            web1.position.set(
                Math.sin(phase) * crankPinOffset * 0.5,
                -2.2 + Math.cos(phase) * crankPinOffset * 0.5,
                zPos - 0.45
            );
            web1.castShadow = true;
            crankGroup.add(web1);

            const web2 = new THREE.Mesh(webGeo, this.materials.crankshaft);
            web2.position.set(
                Math.sin(phase) * crankPinOffset * 0.5,
                -2.2 + Math.cos(phase) * crankPinOffset * 0.5,
                zPos + 0.45
            );
            web2.castShadow = true;
            crankGroup.add(web2);

            // Counterweights
            const counterGeo = new THREE.CylinderGeometry(0.35, 0.35, 0.3, 12, 1, false, 0, Math.PI);
            const counter = new THREE.Mesh(counterGeo, this.materials.crankshaft);
            counter.position.set(
                -Math.sin(phase) * crankPinOffset * 0.7,
                -2.2 - Math.cos(phase) * crankPinOffset * 0.7,
                zPos
            );
            counter.rotation.z = phase + Math.PI;
            counter.rotation.x = Math.PI / 2;
            counter.castShadow = true;
            crankGroup.add(counter);
        }

        // Front snout
        const snoutGeo = new THREE.CylinderGeometry(0.15, 0.15, 1.5, 12);
        const snout = new THREE.Mesh(snoutGeo, this.materials.crankshaft);
        snout.rotation.x = Math.PI / 2;
        snout.position.set(0, -2.2, -this.cylinderSpacing * 2.2);
        crankGroup.add(snout);

        // Timing sprocket
        const sprocketGeo = new THREE.TorusGeometry(0.35, 0.08, 8, 24);
        const sprocket = new THREE.Mesh(sprocketGeo, this.materials.crankshaft);
        sprocket.position.set(0, -2.2, -this.cylinderSpacing * 2.8);
        crankGroup.add(sprocket);

        // Flywheel
        const flywheelGeo = new THREE.CylinderGeometry(0.8, 0.8, 0.3, 32);
        const flywheel = new THREE.Mesh(flywheelGeo, this.materials.crankshaft);
        flywheel.rotation.x = Math.PI / 2;
        flywheel.position.set(0, -2.2, this.cylinderSpacing * 2.5);
        flywheel.castShadow = true;
        crankGroup.add(flywheel);

        this.registerPart(crankGroup, '曲轴', '将活塞的往复运动转换为旋转运动的核心组件。V8采用十字平面曲轴，曲柄销间隔90°，提供均匀的做功间隔和经典的V8排气声浪。');
        this.parts.crankshaft = crankGroup;
        this.scene.add(crankGroup);
    }

    buildPistonsAndRods() {
        const crankPinPhases = [0, Math.PI / 2, Math.PI * 1.5, Math.PI];

        for (let i = 0; i < 8; i++) {
            const bank = i < 4 ? 'left' : 'right';
            const bankIndex = i < 4 ? i : i - 4;
            const zPos = (bankIndex - 1.5) * this.cylinderSpacing;
            const bankAngle = bank === 'left' ? this.vAngle / 2 : -this.vAngle / 2;
            const bankXOffset = bank === 'left' ? -0.8 : 0.8;
            const crankPhase = crankPinPhases[bankIndex];

            // Piston group
            const pistonGroup = new THREE.Group();
            pistonGroup.name = `piston_${i}`;

            // Piston head
            const pistonGeo = new THREE.CylinderGeometry(this.bore / 2 - 0.02, this.bore / 2 - 0.02, 0.35, 24);
            const piston = new THREE.Mesh(pistonGeo, this.materials.piston.clone());
            piston.castShadow = true;
            pistonGroup.add(piston);

            // Piston pin
            const pinGeo = new THREE.CylinderGeometry(0.06, 0.06, 0.6, 12);
            const pin = new THREE.Mesh(pinGeo, this.materials.conRod);
            pin.rotation.z = Math.PI / 2;
            pin.position.y = -0.1;
            pistonGroup.add(pin);

            // Piston rings
            for (let r = 0; r < 3; r++) {
                const ringGeo = new THREE.TorusGeometry(this.bore / 2 - 0.01, 0.015, 8, 24);
                const ring = new THREE.Mesh(ringGeo, this.materials.pistonRing);
                ring.position.y = 0.12 - r * 0.06;
                ring.rotation.x = Math.PI / 2;
                pistonGroup.add(ring);
            }

            // Fire/combustion effect
            const fireGeo = new THREE.SphereGeometry(0.2, 16, 16);
            const fireMat = new THREE.MeshBasicMaterial({
                color: 0xff6633,
                transparent: true,
                opacity: 0.0,
            });
            const fireMesh = new THREE.Mesh(fireGeo, fireMat);
            fireMesh.position.y = 0.3;
            fireMesh.name = `fire_${i}`;
            pistonGroup.add(fireMesh);

            // Set cylinder data
            pistonGroup.rotation.z = bankAngle;
            pistonGroup.userData = {
                bank,
                bankIndex,
                bankAngle,
                bankXOffset,
                crankPhase,
                zPos,
                cylinderNumber: i + 1,
            };

            this.registerPart(pistonGroup, `#${i + 1} 活塞`, `第${i + 1}缸活塞（${bank === 'left' ? '左' : '右'}缸列）。铝合金锻造活塞，承受高温高压，在气缸内做往复运动。顶部承受燃烧压力，通过活塞销与连杆相连。`);
            this.parts.pistons.push(pistonGroup);
            this.scene.add(pistonGroup);

            // Connecting Rod
            const rodGroup = new THREE.Group();
            rodGroup.name = `conrod_${i}`;

            const rodGeo = new THREE.BoxGeometry(0.12, this.conRodLength, 0.08);
            const rod = new THREE.Mesh(rodGeo, this.materials.conRod.clone());
            rod.castShadow = true;
            rodGroup.add(rod);

            // Big end
            const bigEndGeo = new THREE.TorusGeometry(0.18, 0.06, 8, 16);
            const bigEnd = new THREE.Mesh(bigEndGeo, this.materials.conRod);
            bigEnd.position.y = -this.conRodLength / 2;
            bigEnd.rotation.x = Math.PI / 2;
            rodGroup.add(bigEnd);

            // Small end
            const smallEndGeo = new THREE.TorusGeometry(0.08, 0.04, 8, 12);
            const smallEnd = new THREE.Mesh(smallEndGeo, this.materials.conRod);
            smallEnd.position.y = this.conRodLength / 2;
            smallEnd.rotation.x = Math.PI / 2;
            rodGroup.add(smallEnd);

            // Rod bolts
            const boltGeo = new THREE.CylinderGeometry(0.025, 0.025, 0.3, 6);
            [-0.12, 0.12].forEach(offset => {
                const bolt = new THREE.Mesh(boltGeo, this.materials.crankshaft);
                bolt.position.set(offset, -this.conRodLength / 2, 0);
                rodGroup.add(bolt);
            });

            rodGroup.userData = { ...pistonGroup.userData };

            this.registerPart(rodGroup, `#${i + 1} 连杆`, `第${i + 1}缸连杆 - 锻钢制造，连接活塞与曲轴。大头端（Big End）连接曲柄销，小头端（Small End）连接活塞销。`);
            this.parts.connectingRods.push(rodGroup);
            this.scene.add(rodGroup);
        }
    }

    buildValves() {
        for (let i = 0; i < 8; i++) {
            const bank = i < 4 ? 'left' : 'right';
            const bankIndex = i < 4 ? i : i - 4;
            const zPos = (bankIndex - 1.5) * this.cylinderSpacing;
            const bankAngle = bank === 'left' ? this.vAngle / 2 : -this.vAngle / 2;
            const bankXOffset = bank === 'left' ? -0.8 : 0.8;

            // Intake valve
            const intakeValve = this.createValve('intake');
            intakeValve.name = `intakeValve_${i}`;
            intakeValve.userData = {
                type: 'intake',
                cylinderIndex: i,
                bankAngle,
                bankXOffset,
                zPos,
                valveOffset: -0.15,
            };
            this.registerPart(intakeValve, `#${i + 1} 进气门`, `第${i + 1}缸进气门 - 在进气冲程中打开，让新鲜的空气/燃油混合气进入燃烧室。由凸轮轴驱动，气门弹簧提供回位力。`);
            this.parts.valves.push(intakeValve);
            this.scene.add(intakeValve);

            // Exhaust valve
            const exhaustValve = this.createValve('exhaust');
            exhaustValve.name = `exhaustValve_${i}`;
            exhaustValve.userData = {
                type: 'exhaust',
                cylinderIndex: i,
                bankAngle,
                bankXOffset,
                zPos,
                valveOffset: 0.15,
            };
            this.registerPart(exhaustValve, `#${i + 1} 排气门`, `第${i + 1}缸排气门 - 在排气冲程中打开，将燃烧后的废气排出气缸。通常使用耐高温的镍基合金制成。`);
            this.parts.valves.push(exhaustValve);
            this.scene.add(exhaustValve);
        }
    }

    createValve(type) {
        const valveGroup = new THREE.Group();
        const mat = type === 'intake' ? this.materials.intakeValve : this.materials.exhaustValve;

        // Valve stem
        const stemGeo = new THREE.CylinderGeometry(0.03, 0.03, 0.8, 8);
        const stem = new THREE.Mesh(stemGeo, mat.clone());
        valveGroup.add(stem);

        // Valve head (disc)
        const headGeo = new THREE.CylinderGeometry(0.15, 0.12, 0.06, 16);
        const head = new THREE.Mesh(headGeo, mat.clone());
        head.position.y = -0.4;
        valveGroup.add(head);

        // Valve spring
        const springPath = [];
        for (let t = 0; t < Math.PI * 8; t += 0.1) {
            springPath.push(new THREE.Vector3(
                Math.cos(t) * 0.08,
                t * 0.03 - 0.1,
                Math.sin(t) * 0.08
            ));
        }
        const springCurve = new THREE.CatmullRomCurve3(springPath);
        const springGeo = new THREE.TubeGeometry(springCurve, 80, 0.012, 6, false);
        const springMat = new THREE.MeshStandardMaterial({
            color: 0x88aa88,
            roughness: 0.4,
            metalness: 0.8,
        });
        const spring = new THREE.Mesh(springGeo, springMat);
        spring.position.y = 0.15;
        valveGroup.add(spring);

        // Retainer
        const retainerGeo = new THREE.CylinderGeometry(0.1, 0.08, 0.04, 12);
        const retainer = new THREE.Mesh(retainerGeo, this.materials.crankshaft);
        retainer.position.y = 0.4;
        valveGroup.add(retainer);

        return valveGroup;
    }

    buildSparkPlugs() {
        for (let i = 0; i < 8; i++) {
            const bank = i < 4 ? 'left' : 'right';
            const bankIndex = i < 4 ? i : i - 4;
            const zPos = (bankIndex - 1.5) * this.cylinderSpacing;
            const bankAngle = bank === 'left' ? this.vAngle / 2 : -this.vAngle / 2;
            const bankXOffset = bank === 'left' ? -0.8 : 0.8;

            const sparkPlug = this.createSparkPlug();
            sparkPlug.name = `sparkPlug_${i}`;
            sparkPlug.userData = {
                cylinderIndex: i,
                bankAngle,
                bankXOffset,
                zPos,
            };

            this.registerPart(sparkPlug, `#${i + 1} 火花塞`, `第${i + 1}缸火花塞 - 在压缩冲程末端产生高压电弧（约40,000V），点燃压缩后的混合气。中心电极与侧电极之间的间隙约0.7-1.1mm。`);
            this.parts.sparkPlugs.push(sparkPlug);
            this.scene.add(sparkPlug);
        }
    }

    createSparkPlug() {
        const group = new THREE.Group();

        // Hex nut
        const nutGeo = new THREE.CylinderGeometry(0.08, 0.08, 0.12, 6);
        const nut = new THREE.Mesh(nutGeo, this.materials.sparkPlug);
        group.add(nut);

        // Ceramic insulator
        const ceramicGeo = new THREE.CylinderGeometry(0.05, 0.05, 0.3, 12);
        const ceramic = new THREE.Mesh(ceramicGeo, this.materials.sparkPlugCeramic);
        ceramic.position.y = 0.2;
        group.add(ceramic);

        // Terminal
        const termGeo = new THREE.CylinderGeometry(0.03, 0.03, 0.15, 8);
        const terminal = new THREE.Mesh(termGeo, this.materials.sparkPlug);
        terminal.position.y = 0.4;
        group.add(terminal);

        // Electrode
        const electrodeGeo = new THREE.CylinderGeometry(0.015, 0.015, 0.15, 6);
        const electrode = new THREE.Mesh(electrodeGeo, this.materials.sparkPlug);
        electrode.position.y = -0.12;
        group.add(electrode);

        // Spark glow
        const sparkGeo = new THREE.SphereGeometry(0.04, 8, 8);
        const sparkMat = new THREE.MeshBasicMaterial({
            color: 0x44aaff,
            transparent: true,
            opacity: 0,
        });
        const spark = new THREE.Mesh(sparkGeo, sparkMat);
        spark.position.y = -0.18;
        spark.name = 'spark';
        group.add(spark);

        return group;
    }

    buildCamshafts() {
        ['left', 'right'].forEach((bank, bankIdx) => {
            const camGroup = new THREE.Group();
            camGroup.name = `camshaft_${bank}`;

            const bankAngle = bank === 'left' ? this.vAngle / 2 : -this.vAngle / 2;
            const bankXOffset = bank === 'left' ? -0.8 : 0.8;

            // Camshaft main shaft
            const shaftLength = this.cylinderSpacing * 4 + 2;
            const shaftGeo = new THREE.CylinderGeometry(0.08, 0.08, shaftLength, 12);
            const shaft = new THREE.Mesh(shaftGeo, this.materials.camshaft);
            shaft.rotation.x = Math.PI / 2;
            camGroup.add(shaft);

            // Cam lobes
            for (let i = 0; i < 4; i++) {
                const zPos = (i - 1.5) * this.cylinderSpacing;

                const lobeGeo = new THREE.CylinderGeometry(0.16, 0.16, 0.15, 16);
                const intakeLobe = new THREE.Mesh(lobeGeo, this.materials.camshaft);
                intakeLobe.rotation.x = Math.PI / 2;
                intakeLobe.position.z = zPos - 0.15;

                const bumpGeo = new THREE.SphereGeometry(0.08, 8, 8);
                const bump = new THREE.Mesh(bumpGeo, this.materials.camshaft);
                bump.position.set(0.12, 0, 0);
                intakeLobe.add(bump);
                camGroup.add(intakeLobe);

                const exhaustLobe = new THREE.Mesh(lobeGeo.clone(), this.materials.camshaft);
                exhaustLobe.rotation.x = Math.PI / 2;
                exhaustLobe.position.z = zPos + 0.15;
                const bump2 = new THREE.Mesh(bumpGeo.clone(), this.materials.camshaft);
                bump2.position.set(0.12, 0, 0);
                exhaustLobe.add(bump2);
                camGroup.add(exhaustLobe);
            }

            // Cam drive sprocket
            const sprocketGeo = new THREE.TorusGeometry(0.2, 0.04, 8, 20);
            const sprocket = new THREE.Mesh(sprocketGeo, this.materials.camshaft);
            sprocket.position.z = -shaftLength / 2 - 0.2;
            camGroup.add(sprocket);

            // Position camshaft on the engine
            const dist = 2.4;
            camGroup.position.set(
                bankXOffset - Math.sin(bankAngle) * dist,
                Math.cos(bankAngle) * dist,
                0
            );
            camGroup.rotation.z = bankAngle;
            camGroup.userData.baseDist = dist;
            camGroup.userData.bankAngle = bankAngle;
            camGroup.userData.bankXOffset = bankXOffset;

            this.registerPart(camGroup, `${bank === 'left' ? '左' : '右'}凸轮轴`, `${bank === 'left' ? '左' : '右'}缸列凸轮轴 - 控制该缸列4个气缸共8个气门的开闭时机。凸轮轴以曲轴一半的转速旋转（因为四冲程循环需要曲轴转两圈）。`);
            this.parts.camshafts.push(camGroup);
            this.scene.add(camGroup);
        });
    }

    buildIntakeManifold() {
        const manifoldGroup = new THREE.Group();
        manifoldGroup.name = 'intakeManifold';

        // Plenum
        const plenumGeo = new THREE.BoxGeometry(2.5, 0.8, this.cylinderSpacing * 3.5);
        const plenum = new THREE.Mesh(plenumGeo, this.materials.intake);
        plenum.position.set(0, 3.5, 0);
        plenum.castShadow = true;
        manifoldGroup.add(plenum);

        const plenumTopGeo = new THREE.CylinderGeometry(0.6, 0.6, this.cylinderSpacing * 3.5, 16);
        const plenumTop = new THREE.Mesh(plenumTopGeo, this.materials.intake);
        plenumTop.rotation.x = Math.PI / 2;
        plenumTop.position.set(0, 3.9, 0);
        plenumTop.castShadow = true;
        manifoldGroup.add(plenumTop);

        // Runners
        for (let i = 0; i < 4; i++) {
            const zPos = (i - 1.5) * this.cylinderSpacing;

            const runnerGeo = new THREE.CylinderGeometry(0.12, 0.12, 1.5, 12);
            const runnerL = new THREE.Mesh(runnerGeo, this.materials.intake);
            runnerL.position.set(-0.8, 2.8, zPos);
            runnerL.rotation.z = this.vAngle / 4;
            runnerL.castShadow = true;
            manifoldGroup.add(runnerL);

            const runnerR = new THREE.Mesh(runnerGeo.clone(), this.materials.intake);
            runnerR.position.set(0.8, 2.8, zPos);
            runnerR.rotation.z = -this.vAngle / 4;
            runnerR.castShadow = true;
            manifoldGroup.add(runnerR);
        }

        // Throttle body
        const throttleGeo = new THREE.CylinderGeometry(0.25, 0.25, 0.5, 16);
        const throttle = new THREE.Mesh(throttleGeo, this.materials.intake);
        throttle.position.set(0, 4.3, -this.cylinderSpacing * 2);
        throttle.castShadow = true;
        manifoldGroup.add(throttle);

        manifoldGroup.userData.baseY = 0;

        this.registerPart(manifoldGroup, '进气歧管', '将经过空气滤清器和节气门的空气均匀分配到各个气缸。上方的稳压腔（Plenum）确保各缸进气量一致，各分支管（Runner）经过精心设计以优化进气效率。');
        this.parts.intakeManifold = manifoldGroup;
        this.scene.add(manifoldGroup);
    }

    buildExhaustManifold() {
        const manifoldGroup = new THREE.Group();
        manifoldGroup.name = 'exhaustManifold';

        for (let i = 0; i < 4; i++) {
            const zPos = (i - 1.5) * this.cylinderSpacing;

            const pipeGeo = new THREE.CylinderGeometry(0.1, 0.1, 1.8, 12);
            const pipeL = new THREE.Mesh(pipeGeo, this.materials.exhaust);
            pipeL.position.set(-2.8, -0.5, zPos);
            pipeL.rotation.z = -Math.PI / 6;
            pipeL.castShadow = true;
            pipeL.userData.baseX = -2.8;
            manifoldGroup.add(pipeL);

            const pipeR = new THREE.Mesh(pipeGeo.clone(), this.materials.exhaust);
            pipeR.position.set(2.8, -0.5, zPos);
            pipeR.rotation.z = Math.PI / 6;
            pipeR.castShadow = true;
            pipeR.userData.baseX = 2.8;
            manifoldGroup.add(pipeR);
        }

        // Left collector
        const collectorGeo = new THREE.CylinderGeometry(0.2, 0.2, this.cylinderSpacing * 3, 16);
        const collectorL = new THREE.Mesh(collectorGeo, this.materials.exhaust);
        collectorL.rotation.x = Math.PI / 2;
        collectorL.position.set(-3.3, -1.5, 0);
        collectorL.castShadow = true;
        collectorL.userData.baseX = -3.3;
        manifoldGroup.add(collectorL);

        const collectorR = new THREE.Mesh(collectorGeo.clone(), this.materials.exhaust);
        collectorR.rotation.x = Math.PI / 2;
        collectorR.position.set(3.3, -1.5, 0);
        collectorR.castShadow = true;
        collectorR.userData.baseX = 3.3;
        manifoldGroup.add(collectorR);

        this.registerPart(manifoldGroup, '排气歧管', '将各缸排出的高温废气（约800-900°C）收集并导入排气管和催化转换器。材质需要耐受极高温度，通常使用铸铁或不锈钢制造。');
        this.parts.exhaustManifold = manifoldGroup;
        this.scene.add(manifoldGroup);
    }

    buildOilPan() {
        const panGroup = new THREE.Group();
        panGroup.name = 'oilPan';

        const panGeo = new THREE.BoxGeometry(3.5, 0.8, this.cylinderSpacing * 4 + 1);
        const pan = new THREE.Mesh(panGeo, this.materials.oilPan);
        pan.position.set(0, -3.5, 0);
        pan.castShadow = true;
        panGroup.add(pan);

        const plugGeo = new THREE.CylinderGeometry(0.08, 0.08, 0.15, 6);
        const plug = new THREE.Mesh(plugGeo, this.materials.crankshaft);
        plug.position.set(0, -3.95, 0);
        panGroup.add(plug);

        const dipstickGeo = new THREE.CylinderGeometry(0.03, 0.03, 2, 8);
        const dipstick = new THREE.Mesh(dipstickGeo, this.materials.sparkPlug);
        dipstick.position.set(1.5, -2.5, 2);
        panGroup.add(dipstick);

        panGroup.userData.baseY = 0;

        this.registerPart(panGroup, '油底壳', '位于发动机底部的机油储存容器，通常容纳4-8升机油。机油泵从油底壳吸取机油，经过滤清器后输送到发动机各运动部件进行润滑和冷却。');
        this.parts.oilPan = panGroup;
        this.scene.add(panGroup);
    }

    buildTimingSystem() {
        const timingGroup = new THREE.Group();
        timingGroup.name = 'timingSystem';

        // Front timing cover
        const coverGeo = new THREE.BoxGeometry(3.5, 5, 0.2);
        const cover = new THREE.Mesh(coverGeo, this.materials.block.clone());
        cover.position.set(0, -0.5, -this.cylinderSpacing * 2.3);
        cover.castShadow = true;
        timingGroup.add(cover);

        // Timing chain path
        const chainPoints = [];
        for (let i = 0; i <= 60; i++) {
            const t = (i / 60) * Math.PI * 2;
            const x = Math.cos(t) * 1.5;
            const y = Math.sin(t) * 2.5 - 0.5;
            chainPoints.push(new THREE.Vector3(x, y, -this.cylinderSpacing * 2.5));
        }
        const chainCurve = new THREE.CatmullRomCurve3(chainPoints, true);
        const chainGeo = new THREE.TubeGeometry(chainCurve, 120, 0.03, 8, true);
        const chain = new THREE.Mesh(chainGeo, this.materials.timing);
        timingGroup.add(chain);

        timingGroup.userData.baseZ = 0;

        this.registerPart(timingGroup, '正时系统', '通过正时链条连接曲轴和凸轮轴，确保气门开闭与活塞运动精确同步。曲轴每转两圈，凸轮轴转一圈。正时链条上还配有张紧器和导轨。');
        this.parts.timingChain = timingGroup;
        this.scene.add(timingGroup);
    }

    buildAccessories() {
        // Water pump
        const pumpGeo = new THREE.CylinderGeometry(0.4, 0.4, 0.3, 16);
        const pumpMat = new THREE.MeshStandardMaterial({ color: 0x556677, metalness: 0.7, roughness: 0.4 });
        const pump = new THREE.Mesh(pumpGeo, pumpMat);
        pump.rotation.x = Math.PI / 2;
        pump.position.set(0, -0.5, -this.cylinderSpacing * 2.8);
        pump.castShadow = true;
        this.registerPart(pump, '水泵', '由正时链条或皮带驱动，推动冷却液在发动机水套和散热器之间循环，维持发动机工作温度约80-105°C。');
        this.scene.add(pump);

        // Alternator
        const altGeo = new THREE.CylinderGeometry(0.35, 0.35, 0.4, 16);
        const altMat = new THREE.MeshStandardMaterial({ color: 0x667788, metalness: 0.6, roughness: 0.5 });
        const alternator = new THREE.Mesh(altGeo, altMat);
        alternator.rotation.x = Math.PI / 2;
        alternator.position.set(-2.5, -2.5, -2);
        alternator.castShadow = true;
        this.registerPart(alternator, '发电机', '由发动机通过蛇形皮带驱动，输出约14V直流电，为汽车电气系统供电并为蓄电池充电。');
        this.scene.add(alternator);

        // Starter motor
        const starterGeo = new THREE.CylinderGeometry(0.25, 0.25, 0.6, 12);
        const starterMat = new THREE.MeshStandardMaterial({ color: 0x445566, metalness: 0.7, roughness: 0.5 });
        const starter = new THREE.Mesh(starterGeo, starterMat);
        starter.rotation.x = Math.PI / 2;
        starter.position.set(2, -3, 2.5);
        starter.castShadow = true;
        this.registerPart(starter, '起动机', '利用蓄电池电力驱动小齿轮与飞轮齿圈啮合，使发动机获得初始转动力矩，实现点火启动。');
        this.scene.add(starter);
    }

    registerPart(mesh, name, description) {
        this.partNames.set(mesh, { name, description });
        if (mesh.isMesh) {
            this.allMeshes.push(mesh);
        }
        mesh.traverse((child) => {
            if (child.isMesh && child !== mesh) {
                this.allMeshes.push(child);
                this.partNames.set(child, { name, description });
            }
        });
    }

    setupLights() {
        // Ambient
        const ambient = new THREE.AmbientLight(0x334466, 0.5);
        this.scene.add(ambient);

        // Main directional light
        const dirLight = new THREE.DirectionalLight(0xffeedd, 1.2);
        dirLight.position.set(5, 10, 5);
        dirLight.castShadow = true;
        dirLight.shadow.mapSize.width = 2048;
        dirLight.shadow.mapSize.height = 2048;
        dirLight.shadow.camera.near = 0.5;
        dirLight.shadow.camera.far = 50;
        dirLight.shadow.camera.left = -10;
        dirLight.shadow.camera.right = 10;
        dirLight.shadow.camera.top = 10;
        dirLight.shadow.camera.bottom = -10;
        dirLight.shadow.bias = -0.001;
        this.scene.add(dirLight);

        // Fill light
        const fillLight = new THREE.DirectionalLight(0x8899bb, 0.4);
        fillLight.position.set(-5, 3, -5);
        this.scene.add(fillLight);

        // Rim light
        const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.3);
        rimLight.position.set(0, 5, -10);
        this.scene.add(rimLight);

        // Point lights for drama
        const pointLight1 = new THREE.PointLight(0x38bdf8, 0.5, 15);
        pointLight1.position.set(-5, 3, 3);
        this.scene.add(pointLight1);

        const pointLight2 = new THREE.PointLight(0xa78bfa, 0.3, 15);
        pointLight2.position.set(5, 3, -3);
        this.scene.add(pointLight2);

        // Hemisphere light
        const hemiLight = new THREE.HemisphereLight(0x88aacc, 0x333333, 0.3);
        this.scene.add(hemiLight);
    }

    setupControls() {
        this.controls = new OrbitControls(this.camera, this.renderer.domElement);
        this.controls.enableDamping = true;
        this.controls.dampingFactor = 0.08;
        this.controls.enablePan = true;
        this.controls.minDistance = 4;
        this.controls.maxDistance = 25;
        this.controls.target.set(0, -0.5, 0);
        this.controls.update();
    }

    setupEventListeners() {
        window.addEventListener('resize', () => this.onResize());
        this.canvas.addEventListener('mousemove', (e) => this.onMouseMove(e));
        this.canvas.addEventListener('click', (e) => this.onMouseClick(e));
    }

    onResize() {
        this.camera.aspect = window.innerWidth / window.innerHeight;
        this.camera.updateProjectionMatrix();
        this.renderer.setSize(window.innerWidth, window.innerHeight);
    }

    onMouseMove(event) {
        this.mouse.x = (event.clientX / window.innerWidth) * 2 - 1;
        this.mouse.y = -(event.clientY / window.innerHeight) * 2 + 1;

        this.raycaster.setFromCamera(this.mouse, this.camera);
        const intersects = this.raycaster.intersectObjects(this.allMeshes, false);

        const tooltip = document.getElementById('tooltip');
        const tooltipText = document.getElementById('tooltip-text');

        if (intersects.length > 0) {
            const obj = intersects[0].object;
            let partInfo = this.partNames.get(obj);
            if (!partInfo) {
                let parent = obj.parent;
                while (parent && !partInfo) {
                    partInfo = this.partNames.get(parent);
                    parent = parent.parent;
                }
            }

            if (partInfo) {
                this.canvas.style.cursor = 'pointer';
                tooltip.classList.remove('hidden');
                tooltipText.textContent = partInfo.name;
                tooltip.style.left = event.clientX + 15 + 'px';
                tooltip.style.top = event.clientY + 15 + 'px';

                if (this.hoveredPart !== obj) {
                    this.unhighlightPart();
                    this.hoveredPart = obj;
                    this.highlightPart(obj);
                }
            }
        } else {
            this.canvas.style.cursor = 'default';
            tooltip.classList.add('hidden');
            this.unhighlightPart();
            this.hoveredPart = null;
        }
    }

    highlightPart(obj) {
        if (obj.material && obj.material.emissive) {
            obj._originalEmissive = obj.material.emissive.clone();
            obj.material.emissive.set(0x1a3a5a);
        }
    }

    unhighlightPart() {
        if (this.hoveredPart && this.hoveredPart.material && this.hoveredPart.material.emissive) {
            if (this.hoveredPart._originalEmissive) {
                this.hoveredPart.material.emissive.copy(this.hoveredPart._originalEmissive);
            } else {
                this.hoveredPart.material.emissive.set(0x000000);
            }
        }
    }

    onMouseClick(event) {
        this.raycaster.setFromCamera(this.mouse, this.camera);
        const intersects = this.raycaster.intersectObjects(this.allMeshes, false);

        if (intersects.length > 0) {
            const obj = intersects[0].object;
            let partInfo = this.partNames.get(obj);
            if (!partInfo) {
                let parent = obj.parent;
                while (parent && !partInfo) {
                    partInfo = this.partNames.get(parent);
                    parent = parent.parent;
                }
            }

            if (partInfo) {
                this.selectedPart = obj;
                document.getElementById('part-name').textContent = partInfo.name;
                document.getElementById('part-description').textContent = partInfo.description;
                window.dispatchEvent(new CustomEvent('partSelected', { detail: partInfo }));
            }
        }
    }

    // ===== Animation =====
    animate() {
        this.animationFrame = requestAnimationFrame(() => this.animate());

        const delta = this.clock.getDelta();

        // FPS tracking
        this.fpsFrames++;
        this.fpsTime += delta;
        if (this.fpsTime >= 0.5) {
            this.currentFps = Math.round(this.fpsFrames / this.fpsTime);
            this.fpsFrames = 0;
            this.fpsTime = 0;
        }

        if (this.isPlaying) {
            const rps = this.rpm / 60;
            const anglePerSecond = rps * Math.PI * 2;
            this.crankAngle += anglePerSecond * delta;

            if (this.crankAngle > Math.PI * 4) {
                this.crankAngle -= Math.PI * 4;
            }
        }

        this.updateEngine();
        this.updateExplode(delta);
        this.controls.update();
        this.renderer.render(this.scene, this.camera);
        this.updateStatusBar();
    }

    updateEngine() {
        const crankPinPhases = [0, Math.PI / 2, Math.PI * 1.5, Math.PI];

        // Update pistons and connecting rods
        for (let i = 0; i < 8; i++) {
            const pistonGroup = this.parts.pistons[i];
            const rodGroup = this.parts.connectingRods[i];

            if (!pistonGroup || !rodGroup) continue;

            const ud = pistonGroup.userData;
            const bankAngle = ud.bankAngle;
            const bankXOffset = ud.bankXOffset;
            const zPos = ud.zPos;
            const crankPhase = ud.crankPhase;

            const theta = this.crankAngle + crankPhase + (ud.bank === 'right' ? this.vAngle : 0);
            const R = this.stroke / 2;
            const L = this.conRodLength;

            const pistonDisplacement = R * Math.cos(theta) +
                Math.sqrt(L * L - R * R * Math.sin(theta) * Math.sin(theta)) - L;

            const dist = 0.5 + pistonDisplacement;
            const px = bankXOffset - Math.sin(bankAngle) * dist;
            const py = Math.cos(bankAngle) * dist;

            pistonGroup.position.set(px, py, zPos);
            pistonGroup.rotation.z = bankAngle;

            // Connecting rod
            const crankCenterY = -2.2;
            const crankAngleActual = this.crankAngle + crankPhase;
            const crankPinX = Math.sin(crankAngleActual) * R;
            const crankPinY = crankCenterY + Math.cos(crankAngleActual) * R;

            const pistonPinX = px;
            const pistonPinY = py - Math.cos(bankAngle) * 0.1;

            const midX = (pistonPinX + crankPinX) / 2;
            const midY = (pistonPinY + crankPinY) / 2;
            const rodAngle = Math.atan2(pistonPinX - crankPinX, pistonPinY - crankPinY);

            rodGroup.position.set(midX, midY, zPos);
            rodGroup.rotation.z = rodAngle;

            // Fire effect
            const normalizedAngle = ((theta % (Math.PI * 4)) + Math.PI * 4) % (Math.PI * 4);
            const fireMesh = pistonGroup.getObjectByName(`fire_${i}`);
            if (fireMesh) {
                if (normalizedAngle > Math.PI * 2 && normalizedAngle < Math.PI * 2.3) {
                    fireMesh.material.opacity = Math.max(0, 1 - (normalizedAngle - Math.PI * 2) / (Math.PI * 0.3));
                    fireMesh.material.color.setHex(0xff4400);
                    fireMesh.scale.setScalar(1 + Math.random() * 0.3);
                } else {
                    fireMesh.material.opacity = 0;
                }
            }

            // Spark plug sparks
            if (this.parts.sparkPlugs[i]) {
                const spark = this.parts.sparkPlugs[i].getObjectByName('spark');
                if (spark) {
                    if (normalizedAngle > Math.PI * 1.95 && normalizedAngle < Math.PI * 2.05) {
                        spark.material.opacity = 0.8 + Math.random() * 0.2;
                        spark.scale.setScalar(1 + Math.random() * 0.5);
                    } else {
                        spark.material.opacity = 0;
                    }
                }
            }
        }

        // Update valve positions
        for (let v = 0; v < this.parts.valves.length; v++) {
            const valve = this.parts.valves[v];
            if (!valve) continue;

            const ud = valve.userData;
            const cylIdx = ud.cylinderIndex;
            const pistonUd = this.parts.pistons[cylIdx]?.userData;
            if (!pistonUd) continue;

            const bankAngle = ud.bankAngle;
            const bankXOffset = ud.bankXOffset;
            const zPos = ud.zPos + ud.valveOffset;

            const crankPhase = pistonUd.crankPhase;
            const theta = this.crankAngle + crankPhase + (pistonUd.bank === 'right' ? this.vAngle : 0);
            const normalizedAngle = ((theta % (Math.PI * 4)) + Math.PI * 4) % (Math.PI * 4);

            let valveLift = 0;
            if (ud.type === 'intake') {
                if (normalizedAngle < Math.PI) {
                    valveLift = Math.sin(normalizedAngle) * 0.25;
                }
            } else {
                if (normalizedAngle > Math.PI * 3) {
                    valveLift = Math.sin(normalizedAngle - Math.PI * 3) * 0.25;
                }
            }

            const valveDist = 2.3;
            const vx = bankXOffset - Math.sin(bankAngle) * (valveDist + valveLift);
            const vy = Math.cos(bankAngle) * (valveDist + valveLift);

            valve.position.set(vx, vy, zPos);
            valve.rotation.z = bankAngle;
        }

        // Update spark plug positions (static)
        for (let i = 0; i < this.parts.sparkPlugs.length; i++) {
            const sp = this.parts.sparkPlugs[i];
            if (!sp) continue;

            const ud = sp.userData;
            const bankAngle = ud.bankAngle;
            const bankXOffset = ud.bankXOffset;
            const zPos = ud.zPos;

            const spDist = 2.6;
            sp.position.set(
                bankXOffset - Math.sin(bankAngle) * spDist,
                Math.cos(bankAngle) * spDist,
                zPos
            );
            sp.rotation.z = bankAngle;
        }

        // Rotate camshaft sprockets
        this.parts.camshafts.forEach(cam => {
            if (cam) {
                cam.children.forEach(child => {
                    if (child.geometry && child.geometry.type === 'TorusGeometry') {
                        child.rotation.y = this.crankAngle / 2;
                    }
                });
            }
        });
    }

    updateExplode(delta) {
        const target = this.isExploded ? 1 : 0;
        this.explodeAmount += (target - this.explodeAmount) * delta * 3;

        if (Math.abs(this.explodeAmount - target) < 0.001) {
            this.explodeAmount = target;
        }

        const amount = this.explodeAmount;

        // Intake manifold rises
        if (this.parts.intakeManifold) {
            this.parts.intakeManifold.position.y = amount * 5;
        }

        // Oil pan drops
        if (this.parts.oilPan) {
            this.parts.oilPan.position.y = amount * -4;
        }

        // Exhaust spreads outward
        if (this.parts.exhaustManifold) {
            this.parts.exhaustManifold.children.forEach(child => {
                if (child.userData.baseX !== undefined) {
                    const sign = child.userData.baseX < 0 ? -1 : 1;
                    child.position.x = child.userData.baseX + sign * amount * 3;
                }
            });
        }

        // Timing chain goes forward
        if (this.parts.timingChain) {
            this.parts.timingChain.position.z = amount * -3;
        }

        // Camshafts move outward and up
        this.parts.camshafts.forEach((cam) => {
            if (cam && cam.userData.baseDist !== undefined) {
                const dist = cam.userData.baseDist + amount * 3;
                const bankAngle = cam.userData.bankAngle;
                const bankXOffset = cam.userData.bankXOffset;
                cam.position.set(
                    bankXOffset - Math.sin(bankAngle) * dist,
                    Math.cos(bankAngle) * dist + amount * 2,
                    0
                );
            }
        });
    }

    updateStatusBar() {
        const statusRpm = document.getElementById('status-rpm');
        const statusAngle = document.getElementById('status-angle');
        const statusStroke = document.getElementById('status-stroke');
        const statusCylinder = document.getElementById('status-cylinder');
        const statusFps = document.getElementById('status-fps');

        if (statusRpm) statusRpm.textContent = `${Math.round(this.rpm)} RPM`;
        if (statusAngle) statusAngle.textContent = `${Math.round((this.crankAngle * 180 / Math.PI) % 720)}°`;

        const theta = this.crankAngle % (Math.PI * 4);
        let strokeName = '进气';
        let activeStroke = 'intake';
        if (theta < Math.PI) {
            strokeName = '进气';
            activeStroke = 'intake';
        } else if (theta < Math.PI * 2) {
            strokeName = '压缩';
            activeStroke = 'compression';
        } else if (theta < Math.PI * 3) {
            strokeName = '做功';
            activeStroke = 'power';
        } else {
            strokeName = '排气';
            activeStroke = 'exhaust';
        }

        if (statusStroke) statusStroke.textContent = strokeName;
        if (statusFps) statusFps.textContent = this.currentFps;

        document.querySelectorAll('.stroke-card').forEach(card => card.classList.remove('active'));
        const activeCard = document.querySelector(`[data-stroke="${activeStroke}"]`);
        if (activeCard) activeCard.classList.add('active');

        const firingIdx = Math.floor((theta / (Math.PI * 4)) * 8) % 8;
        const firingCyl = this.firingOrder[firingIdx] + 1;
        if (statusCylinder) statusCylinder.textContent = `#${firingCyl}`;
    }

    // ===== Public API =====
    setRPM(rpm) {
        this.rpm = Math.max(0, Math.min(8000, rpm));
    }

    play() {
        this.isPlaying = true;
    }

    pause() {
        this.isPlaying = false;
    }

    step() {
        this.isPlaying = false;
        this.crankAngle += Math.PI / 36;
    }

    toggleExplode() {
        this.isExploded = !this.isExploded;
    }

    setExploded(val) {
        this.isExploded = val;
    }

    toggleXray() {
        this.isXray = !this.isXray;
        this.applyXray();
    }

    setXray(val) {
        this.isXray = val;
        this.applyXray();
    }

    applyXray() {
        if (this.parts.block) {
            this.parts.block.traverse(child => {
                if (child.isMesh) {
                    if (this.isXray) {
                        child.material = this.materials.blockXray.clone();
                    } else {
                        child.material = this.materials.block.clone();
                    }
                }
            });
        }
    }

    setVisibility(part, visible) {
        this.visibility[part] = visible;
        switch (part) {
            case 'block':
                if (this.parts.block) this.parts.block.visible = visible;
                break;
            case 'pistons':
                this.parts.pistons.forEach(p => { if (p) p.visible = visible; });
                this.parts.connectingRods.forEach(r => { if (r) r.visible = visible; });
                break;
            case 'crankshaft':
                if (this.parts.crankshaft) this.parts.crankshaft.visible = visible;
                break;
            case 'valves':
                this.parts.valves.forEach(v => { if (v) v.visible = visible; });
                break;
            case 'sparkplugs':
                this.parts.sparkPlugs.forEach(s => { if (s) s.visible = visible; });
                break;
            case 'camshafts':
                this.parts.camshafts.forEach(c => { if (c) c.visible = visible; });
                break;
        }
    }

    setView(viewName) {
        const target = new THREE.Vector3(0, -0.5, 0);
        let pos;

        switch (viewName) {
            case 'front':
                pos = new THREE.Vector3(0, 0, 12);
                break;
            case 'side':
                pos = new THREE.Vector3(12, 0, 0);
                break;
            case 'top':
                pos = new THREE.Vector3(0, 12, 0.1);
                break;
            case 'angle':
                pos = new THREE.Vector3(8, 6, 10);
                break;
            default:
                pos = new THREE.Vector3(8, 6, 10);
        }

        this.animateCamera(pos, target);
    }

    animateCamera(targetPosition, lookAtTarget) {
        const startPos = this.camera.position.clone();
        const startTime = performance.now();
        const duration = 1000;

        const animateStep = () => {
            const elapsed = performance.now() - startTime;
            const t = Math.min(elapsed / duration, 1);
            const ease = 1 - Math.pow(1 - t, 3);

            this.camera.position.lerpVectors(startPos, targetPosition, ease);
            this.controls.target.copy(lookAtTarget);
            this.controls.update();

            if (t < 1) {
                requestAnimationFrame(animateStep);
            }
        };

        animateStep();
    }

    resetView() {
        this.setView('angle');
    }

    dispose() {
        if (this.animationFrame) {
            cancelAnimationFrame(this.animationFrame);
        }
        this.renderer.dispose();
        this.controls.dispose();
    }
}

// Export to global scope for UI access
window.V8Engine3D = V8Engine3D;
window.engine3D = null;
