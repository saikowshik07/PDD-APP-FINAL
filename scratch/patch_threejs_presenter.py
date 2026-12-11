import os

# 1. Update js/script.js and script.js with Three.js 3D WebGL Avatar
def apply_threejs_patch(filepath):
    print(f"Applying Three.js 3D Avatar Patch to {filepath}...")
    with open(filepath, 'r', encoding='utf-8') as f:
        content = f.read()

    start_marker = "const avatarRenderer = {"
    auth_marker = "// 2. USER AUTHENTICATION"
    
    start_idx = content.find(start_marker)
    if start_idx == -1:
        print(f"Error: Could not find start marker in {filepath}")
        return False
        
    auth_idx = content.find(auth_marker)
    if auth_idx == -1:
        print(f"Error: Could not find auth marker in {filepath}")
        return False
        
    end_idx = content.rfind("};", start_idx, auth_idx)
    if end_idx == -1:
        print(f"Error: Could not find closing bracket in {filepath}")
        return False
        
    end_idx += 2 # include };

    threejs_avatar_code = """const avatarRenderer = {
    scene: null,
    camera: null,
    renderer: null,
    animationLoopId: null,
    isInitialized: false,
    useGLB: false,
    glbModel: null,
    glbBones: {},
    glbHeadMesh: null,
    currentGestureState: 'default',
    interpolationRate: 0.08,
    eyeBlinking: false,

    joints: {
        holoOuter: null,
        holoInner: null,
        holoCore: null
    },

    targetRotationsGLB: {
        'LeftShoulder': { x: 0, y: 0, z: 0 },
        'LeftArm': { x: 0.2, y: 0.1, z: 1.35 },
        'LeftForeArm': { x: 0.15, y: 0, z: 0 },
        'LeftHand': { x: 0, y: 0, z: 0 },
        'RightShoulder': { x: 0, y: 0, z: 0 },
        'RightArm': { x: 0.2, y: -0.1, z: -1.35 },
        'RightForeArm': { x: -0.15, y: 0, z: 0 },
        'RightHand': { x: 0, y: 0, z: 0 },
        'Head': { x: 0, y: 0, z: 0 },
        'Neck': { x: 0, y: 0, z: 0 },
        'Spine': { x: 0, y: 0, z: 0 },
        'Spine1': { x: 0, y: 0, z: 0 }
    },

    glbPresets: {
        'default': {
            'LeftShoulder': { x: 0, y: 0, z: 0 },
            'LeftArm': { x: 0.2, y: 0.1, z: 1.35 },
            'LeftForeArm': { x: 0.15, y: 0, z: 0 },
            'LeftHand': { x: 0, y: 0, z: 0 },
            'RightShoulder': { x: 0, y: 0, z: 0 },
            'RightArm': { x: 0.2, y: -0.1, z: -1.35 },
            'RightForeArm': { x: -0.15, y: 0, z: 0 },
            'RightHand': { x: 0, y: 0, z: 0 },
            'Head': { x: 0, y: 0, z: 0 }
        },
        'hello': {
            'LeftShoulder': { x: 0, y: 0, z: 0 },
            'LeftArm': { x: 0.2, y: 0.1, z: 1.35 },
            'LeftForeArm': { x: 0.15, y: 0, z: 0 },
            'RightShoulder': { x: 0, y: 0, z: -0.1 },
            'RightArm': { x: 0.6, y: -0.5, z: -1.8 },
            'RightForeArm': { x: -1.0, y: 0.2, z: -0.3 },
            'RightHand': { x: -0.2, y: 0.1, z: 0.1 },
            'Head': { x: 0.0, y: -0.1, z: -0.05 }
        },
        'hi': {
            'LeftShoulder': { x: 0, y: 0, z: 0 },
            'LeftArm': { x: 0.2, y: 0.1, z: 1.35 },
            'LeftForeArm': { x: 0.15, y: 0, z: 0 },
            'RightShoulder': { x: 0, y: 0, z: -0.1 },
            'RightArm': { x: 0.6, y: -0.5, z: -1.8 },
            'RightForeArm': { x: -1.0, y: 0.2, z: -0.3 },
            'RightHand': { x: -0.2, y: 0.1, z: 0.1 },
            'Head': { x: 0.0, y: -0.1, z: -0.05 }
        },
        'thank_you': {
            'LeftShoulder': { x: 0, y: 0, z: 0 },
            'LeftArm': { x: 0.2, y: 0.1, z: 1.35 },
            'LeftForeArm': { x: 0.15, y: 0, z: 0 },
            'RightShoulder': { x: 0, y: 0, z: 0.05 },
            'RightArm': { x: 0.7, y: -0.15, z: -1.3 },
            'RightForeArm': { x: -1.25, y: 0.1, z: 0.1 },
            'Head': { x: 0.08, y: 0, z: 0 }
        },
        'help': {
            'LeftShoulder': { x: 0.05, y: 0.1, z: 0 },
            'LeftArm': { x: 0.45, y: 0.2, z: 0.8 },
            'LeftForeArm': { x: 0.7, y: 0.1, z: 0 },
            'RightShoulder': { x: -0.05, y: -0.1, z: 0 },
            'RightArm': { x: 0.45, y: -0.2, z: -0.8 },
            'RightForeArm': { x: -0.7, y: -0.1, z: 0 },
            'Head': { x: 0.05, y: 0, z: 0 }
        },
        'emergency': {
            'LeftShoulder': { x: 0.1, y: 0.1, z: 0 },
            'LeftArm': { x: 0.8, y: 0.3, z: 0.6 },
            'LeftForeArm': { x: 0.8, y: 0, z: 0.1 },
            'RightShoulder': { x: 0.1, y: -0.1, z: 0 },
            'RightArm': { x: 0.8, y: -0.3, z: -0.6 },
            'RightForeArm': { x: -0.8, y: 0, z: -0.1 },
            'Head': { x: 0.08, y: 0.05, z: 0 }
        },
        'food': {
            'LeftShoulder': { x: 0, y: 0, z: 0 },
            'LeftArm': { x: 0.2, y: 0.1, z: 1.35 },
            'LeftForeArm': { x: 0.15, y: 0, z: 0 },
            'RightShoulder': { x: 0, y: 0, z: 0 },
            'RightArm': { x: 0.6, y: -0.3, z: -1.2 },
            'RightForeArm': { x: -1.4, y: 0.1, z: 0 },
            'Head': { x: -0.08, y: -0.1, z: 0 }
        },
        'water': {
            'LeftShoulder': { x: 0, y: 0, z: 0 },
            'LeftArm': { x: 0.2, y: 0.1, z: 1.35 },
            'LeftForeArm': { x: 0.15, y: 0, z: 0 },
            'RightShoulder': { x: 0, y: 0, z: 0 },
            'RightArm': { x: 0.5, y: -0.25, z: -1.15 },
            'RightForeArm': { x: -1.3, y: 0.15, z: 0.1 },
            'Head': { x: -0.04, y: -0.05, z: 0 }
        },
        'good_morning': {
            'LeftShoulder': { x: 0, y: 0, z: 0 },
            'LeftArm': { x: 0.2, y: 0.1, z: 1.35 },
            'LeftForeArm': { x: 0.15, y: 0, z: 0 },
            'RightShoulder': { x: 0, y: 0, z: 0 },
            'RightArm': { x: 0.4, y: -0.4, z: -1.3 },
            'RightForeArm': { x: -0.8, y: 0, z: 0 },
            'Head': { x: 0.05, y: 0, z: 0 }
        },
        'good_evening': {
            'LeftShoulder': { x: 0, y: 0, z: 0 },
            'LeftArm': { x: 0.2, y: 0.1, z: 1.35 },
            'LeftForeArm': { x: 0.15, y: 0, z: 0 },
            'RightShoulder': { x: 0, y: 0, z: 0 },
            'RightArm': { x: 0.3, y: -0.4, z: -1.1 },
            'RightForeArm': { x: -0.7, y: 0, z: 0 },
            'Head': { x: 0.03, y: 0, z: 0 }
        },
        'how_are_you': {
            'LeftShoulder': { x: 0.05, y: 0.1, z: 0 },
            'LeftArm': { x: 0.4, y: 0.2, z: 1.0 },
            'LeftForeArm': { x: 0.7, y: 0, z: 0 },
            'RightShoulder': { x: -0.05, y: -0.1, z: 0 },
            'RightArm': { x: 0.4, y: -0.2, z: -1.0 },
            'RightForeArm': { x: -0.7, y: 0, z: 0 },
            'Head': { x: 0.02, y: 0, z: 0 }
        },
        'my_name_is': {
            'LeftShoulder': { x: 0, y: 0, z: 0 },
            'LeftArm': { x: 0.2, y: 0.1, z: 1.35 },
            'LeftForeArm': { x: 0.15, y: 0, z: 0 },
            'RightShoulder': { x: 0, y: 0, z: 0 },
            'RightArm': { x: 0.4, y: -0.15, z: -0.85 },
            'RightForeArm': { x: -0.7, y: 0.2, z: 0 },
            'Head': { x: 0.05, y: 0, z: 0 }
        },
        'yes': {
            'LeftShoulder': { x: 0, y: 0, z: 0 },
            'LeftArm': { x: 0.2, y: 0.1, z: 1.35 },
            'LeftForeArm': { x: 0.15, y: 0, z: 0 },
            'RightShoulder': { x: 0, y: 0, z: 0 },
            'RightArm': { x: 0.3, y: -0.1, z: -1.1 },
            'RightForeArm': { x: -0.7, y: 0, z: 0 },
            'Head': { x: 0.1, y: 0, z: 0 }
        },
        'no': {
            'LeftShoulder': { x: 0, y: 0, z: 0 },
            'LeftArm': { x: 0.2, y: 0.1, z: 1.35 },
            'LeftForeArm': { x: 0.15, y: 0, z: 0 },
            'RightShoulder': { x: 0, y: 0, z: 0 },
            'RightArm': { x: 0.4, y: -0.2, z: -1.2 },
            'RightForeArm': { x: -0.9, y: 0, z: 0 },
            'Head': { x: 0, y: 0.15, z: 0 }
        },
        'stop': {
            'LeftShoulder': { x: 0, y: 0, z: 0 },
            'LeftArm': { x: 0.2, y: 0.1, z: 1.35 },
            'LeftForeArm': { x: 0.15, y: 0, z: 0 },
            'RightShoulder': { x: 0, y: 0, z: 0 },
            'RightArm': { x: 0.8, y: -0.2, z: -1.0 },
            'RightForeArm': { x: -0.3, y: 0, z: 0 },
            'Head': { x: -0.05, y: 0, z: 0 }
        },
        'ok': {
            'LeftShoulder': { x: 0, y: 0, z: 0 },
            'LeftArm': { x: 0.2, y: 0.1, z: 1.35 },
            'LeftForeArm': { x: 0.15, y: 0, z: 0 },
            'RightShoulder': { x: 0, y: 0, z: 0 },
            'RightArm': { x: 0.55, y: -0.35, z: -1.5 },
            'RightForeArm': { x: -1.0, y: 0.1, z: 0 },
            'Head': { x: 0.05, y: 0, z: 0 }
        },
        'fine': {
            'LeftShoulder': { x: 0, y: 0, z: 0 },
            'LeftArm': { x: 0.2, y: 0.1, z: 1.35 },
            'LeftForeArm': { x: 0.15, y: 0, z: 0 },
            'RightShoulder': { x: 0, y: 0, z: 0 },
            'RightArm': { x: 0.4, y: -0.1, z: -0.95 },
            'RightForeArm': { x: -1.1, y: 0.2, z: 0 },
            'Head': { x: 0.05, y: 0, z: 0 }
        },
        'please': {
            'LeftShoulder': { x: 0, y: 0, z: 0 },
            'LeftArm': { x: 0.5, y: 0.15, z: 0.95 },
            'LeftForeArm': { x: 0.95, y: 0, z: 0 },
            'RightShoulder': { x: 0, y: 0, z: 0 },
            'RightArm': { x: 0.5, y: -0.15, z: -0.95 },
            'RightForeArm': { x: -0.95, y: 0, z: 0 },
            'Head': { x: 0.05, y: 0, z: 0 }
        },
        'sorry': {
            'LeftShoulder': { x: 0, y: 0, z: 0 },
            'LeftArm': { x: 0.2, y: 0.1, z: 1.35 },
            'LeftForeArm': { x: 0.15, y: 0, z: 0 },
            'RightShoulder': { x: 0, y: 0, z: 0 },
            'RightArm': { x: 0.45, y: -0.15, z: -0.9 },
            'RightForeArm': { x: -1.2, y: 0.1, z: 0 },
            'Head': { x: 0.08, y: 0, z: 0 }
        },
        'good_night': {
            'LeftShoulder': { x: 0, y: 0, z: 0 },
            'LeftArm': { x: 0.2, y: 0.1, z: 1.35 },
            'LeftForeArm': { x: 0.15, y: 0, z: 0 },
            'RightShoulder': { x: 0, y: 0, z: 0 },
            'RightArm': { x: 0.45, y: -0.3, z: -1.2 },
            'RightForeArm': { x: -0.85, y: 0, z: 0 },
            'Head': { x: -0.05, y: 0, z: 0 }
        },
        'love': {
            'LeftShoulder': { x: 0, y: 0, z: 0 },
            'LeftArm': { x: 0.2, y: 0.1, z: 1.35 },
            'LeftForeArm': { x: 0.15, y: 0, z: 0 },
            'RightShoulder': { x: 0, y: 0, z: 0 },
            'RightArm': { x: 0.55, y: -0.3, z: -1.35 },
            'RightForeArm': { x: -1.0, y: 0, z: 0 },
            'Head': { x: 0.05, y: 0, z: 0 }
        },
        'friend': {
            'LeftShoulder': { x: 0, y: 0, z: 0 },
            'LeftArm': { x: 0.4, y: 0.2, z: 1.0 },
            'LeftForeArm': { x: 0.7, y: 0, z: 0 },
            'RightShoulder': { x: 0, y: 0, z: 0 },
            'RightArm': { x: 0.4, y: -0.2, z: -1.0 },
            'RightForeArm': { x: -0.7, y: 0, z: 0 },
            'Head': { x: 0.05, y: 0, z: 0 }
        },
        'need_doctor': {
            'LeftShoulder': { x: 0, y: 0, z: 0 },
            'LeftArm': { x: 0.3, y: 0.1, z: 0.95 },
            'LeftForeArm': { x: 0.8, y: 0.15, z: 0 },
            'RightShoulder': { x: 0, y: 0, z: 0 },
            'RightArm': { x: 0.45, y: -0.1, z: -0.85 },
            'RightForeArm': { x: -1.15, y: -0.1, z: 0 },
            'Head': { x: 0.05, y: 0, z: 0 }
        },
        'call_police': {
            'LeftShoulder': { x: 0, y: 0, z: 0 },
            'LeftArm': { x: 0.2, y: 0.1, z: 1.35 },
            'LeftForeArm': { x: 0.15, y: 0, z: 0 },
            'RightShoulder': { x: 0, y: 0, z: 0 },
            'RightArm': { x: 0.65, y: -0.4, z: -1.6 },
            'RightForeArm': { x: -1.2, y: 0.2, z: 0 },
            'Head': { x: -0.05, y: 0, z: 0 }
        },
        'hospital': {
            'LeftShoulder': { x: 0, y: 0, z: 0 },
            'LeftArm': { x: 1.15, y: 0.2, z: 0.45 },
            'LeftForeArm': { x: 0.9, y: 0.2, z: 0 },
            'RightShoulder': { x: 0, y: 0, z: 0 },
            'RightArm': { x: 1.15, y: -0.2, z: -0.45 },
            'RightForeArm': { x: -0.9, y: -0.2, z: 0 },
            'Head': { x: 0.05, y: 0, z: 0 }
        },
        'doctor': {
            'LeftShoulder': { x: 0, y: 0, z: 0 },
            'LeftArm': { x: 0.3, y: 0.1, z: 0.95 },
            'LeftForeArm': { x: 0.8, y: 0.15, z: 0 },
            'RightShoulder': { x: 0, y: 0, z: 0 },
            'RightArm': { x: 0.45, y: -0.1, z: -0.85 },
            'RightForeArm': { x: -1.15, y: -0.1, z: 0 },
            'Head': { x: 0.05, y: 0, z: 0 }
        }
    },

    init(canvasId) {
        const canvas = document.getElementById(canvasId);
        if (!canvas) return;

        const width = canvas.clientWidth || 300;
        const height = canvas.clientHeight || 300;

        // Scene, Camera, and WebGL Renderer
        this.scene = new THREE.Scene();
        this.camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 100);
        this.camera.position.set(0, 1.35, 2.1); // Framed on chest-up portrait format

        this.renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, alpha: true });
        this.renderer.setSize(width, height, false);
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        this.renderer.shadowMap.enabled = true;
        this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

        // Cinematic Exposure & ACES Filmic Tone Mapping (Like MetaHuman/Unreal Engine)
        this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
        this.renderer.toneMappingExposure = 1.25;
        this.renderer.outputEncoding = THREE.sRGBEncoding;

        // Upgraded multi-point studio lighting rig
        const ambientLight = new THREE.AmbientLight(0x2d2d3a, 0.45);
        this.scene.add(ambientLight);

        // Key Light (Warm soft sunlight)
        const keyLight = new THREE.DirectionalLight(0xfff0e3, 1.6);
        keyLight.position.set(3, 4, 3.5);
        keyLight.castShadow = true;
        keyLight.shadow.mapSize.width = 2048;
        keyLight.shadow.mapSize.height = 2048;
        keyLight.shadow.bias = -0.0006;
        this.scene.add(keyLight);

        // Fill Light (Cool shadow fill)
        const fillLight = new THREE.DirectionalLight(0xdfebff, 0.95);
        fillLight.position.set(-3, 2, 2.5);
        this.scene.add(fillLight);

        // Powerful Rim Light 1 (Cyan outline)
        const rimLight1 = new THREE.DirectionalLight(0xddf5ff, 2.6);
        rimLight1.position.set(-2, 3.5, -4);
        this.scene.add(rimLight1);

        // Powerful Rim Light 2 (Warm outline)
        const rimLight2 = new THREE.DirectionalLight(0xfff5ee, 2.2);
        rimLight2.position.set(2, 2.5, -4);
        this.scene.add(rimLight2);

        // Bottom Bounce Light (Warm ground bounce)
        const bounceLight = new THREE.DirectionalLight(0x3d2716, 0.35);
        bounceLight.position.set(0, -3, 0);
        this.scene.add(bounceLight);

        // Ground shadow catcher plane (Shadow Grounding)
        const floorGeo = new THREE.PlaneGeometry(10, 10);
        const floorMat = new THREE.ShadowMaterial({ opacity: 0.45 });
        const floor = new THREE.Mesh(floorGeo, floorMat);
        floor.rotation.x = -Math.PI / 2;
        floor.position.y = -0.65;
        floor.receiveShadow = true;
        this.scene.add(floor);

        // Build glowing tech holographic pedestal placeholder (Non-geometric avatar loading)
        this.buildHumanMaleMesh();

        // Load photorealistic GLB Rig from visage CDN
        this.loadGLBAvatar();

        this.isInitialized = true;
        this.startRenderLoop();

        window.addEventListener('resize', () => this.handleResize());
    },

    loadGLBAvatar() {
        if (typeof THREE.GLTFLoader === 'undefined') {
            console.warn("GLTFLoader not loaded.");
            return;
        }

        const loader = new THREE.GLTFLoader();
        const url = 'https://readyplayerme.github.io/visage/male.glb';
        
        const overlay = document.getElementById('tts-avatar-status');
        if (overlay) {
            overlay.textContent = "INITIALIZING META-HUMAN GLB RIG...";
        }

        loader.load(url, (gltf) => {
            console.log("MetaHuman GLB loaded.");
            const toRemove = [];
            this.scene.traverse((child) => {
                if (child.name === 'procedural_avatar_root') {
                    toRemove.push(child);
                }
            });
            toRemove.forEach(r => this.scene.remove(r));

            this.glbModel = gltf.scene;
            this.scene.add(this.glbModel);
            this.glbModel.position.set(0, -0.65, 0);
            this.glbModel.scale.set(0.92, 0.92, 0.92);

            this.glbModel.traverse((child) => {
                if (child.isMesh) {
                    child.castShadow = true;
                    child.receiveShadow = true;

                    if (child.material) {
                        const matName = child.name.toLowerCase();
                        if (matName.includes("skin") || matName.includes("head") || matName.includes("face") || matName.includes("body")) {
                            child.material.roughness = 0.46;
                            child.material.metalness = 0.0;
                        } else if (matName.includes("eye") || matName.includes("cornea") || matName.includes("sclera")) {
                            child.material.roughness = 0.05;
                            child.material.metalness = 0.15;
                        } else if (matName.includes("hair") || matName.includes("brow") || matName.includes("beard")) {
                            child.material.roughness = 0.85;
                            child.material.metalness = 0.0;
                        } else if (matName.includes("suit") || matName.includes("cloth") || matName.includes("jacket") || matName.includes("shirt")) {
                            child.material.roughness = 0.72;
                            child.material.metalness = 0.05;
                        } else if (matName.includes("tie")) {
                            child.material.roughness = 0.32;
                            child.material.metalness = 0.1;
                        }
                    }
                }
            });

            this.mapGLBBones();
            this.useGLB = true;

            if (overlay) {
                overlay.textContent = "AI AVATAR: META-HUMAN ACTIVE";
                overlay.style.color = "var(--accent-green)";
            }
        }, (xhr) => {
        }, (error) => {
            console.warn("GLB load failed (Offline mode active). Loading diagnostic pedestal.", error);
            this.useGLB = false;
            if (overlay) {
                overlay.textContent = "AI AVATAR: DIAGNOSTIC PEDESTAL ACTIVE (OFFLINE)";
                overlay.style.color = "var(--accent-cyan)";
            }
        });
    },

    mapGLBBones() {
        this.glbBones = {};
        this.glbModel.traverse((child) => {
            if (child.isBone) {
                const name = child.name;
                const bonesToMap = [
                    'LeftShoulder', 'LeftArm', 'LeftForeArm', 'LeftHand',
                    'RightShoulder', 'RightArm', 'RightForeArm', 'RightHand',
                    'Spine', 'Spine1', 'Spine2', 'Neck', 'Head'
                ];
                
                bonesToMap.forEach(bKey => {
                    if (name.includes(bKey)) {
                        this.glbBones[bKey] = child;
                    }
                });

                const fingers = ['Thumb', 'Index', 'Middle', 'Ring', 'Pinky'];
                fingers.forEach(f => {
                    for (let s = 1; s <= 3; s++) {
                        const lKey = `LeftHand${f}${s}`;
                        const rKey = `RightHand${f}${s}`;
                        if (name.includes(lKey)) this.glbBones[lKey] = child;
                        if (name.includes(rKey)) this.glbBones[rKey] = child;
                    }
                });
            }
            if (child.isMesh && (child.name.includes("Head") || child.name.includes("Avatar"))) {
                this.glbHeadMesh = child;
            }
        });
    },

    buildHumanMaleMesh() {
        const baseGroup = new THREE.Group();
        baseGroup.name = 'procedural_avatar_root';
        this.scene.add(baseGroup);

        const holoCyan = new THREE.MeshBasicMaterial({ color: 0x00f0ff, wireframe: true, transparent: true, opacity: 0.2 });
        const holoPurple = new THREE.MeshBasicMaterial({ color: 0x7000ff, wireframe: true, transparent: true, opacity: 0.12 });

        const ringOuter = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.015, 8, 32), holoCyan);
        ringOuter.rotation.x = Math.PI / 2;
        ringOuter.position.y = 0.5;
        baseGroup.add(ringOuter);
        this.joints.holoOuter = ringOuter;

        const ringInner = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.012, 8, 32), holoPurple);
        ringInner.rotation.x = Math.PI / 2;
        ringInner.position.y = 0.5;
        baseGroup.add(ringInner);
        this.joints.holoInner = ringInner;

        const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 1), holoCyan);
        core.position.y = 0.5;
        baseGroup.add(core);
        this.joints.holoCore = core;
    },

    startRenderLoop() {
        const render = () => {
            this.updatePhysicsEngine();
            if (this.renderer && this.scene && this.camera) {
                this.renderer.render(this.scene, this.camera);
            }
            this.animationLoopId = requestAnimationFrame(render);
        };
        this.animationLoopId = requestAnimationFrame(render);
    },

    setBlinking(blink) {
        this.eyeBlinking = blink;
        if (this.useGLB && this.glbHeadMesh && this.glbHeadMesh.morphTargetInfluences) {
            const lBlink = this.glbHeadMesh.morphTargetDictionary['eyeBlinkLeft'] || this.glbHeadMesh.morphTargetDictionary['eyeBlink_L'];
            const rBlink = this.glbHeadMesh.morphTargetDictionary['eyeBlinkRight'] || this.glbHeadMesh.morphTargetDictionary['eyeBlink_R'];
            if (lBlink !== undefined) this.glbHeadMesh.morphTargetInfluences[lBlink] = blink ? 1.0 : 0.0;
            if (rBlink !== undefined) this.glbHeadMesh.morphTargetInfluences[rBlink] = blink ? 1.0 : 0.0;
        }
    },

    updatePhysicsEngine() {
        if (!this.isInitialized) return;

        const rate = this.interpolationRate * AppState.ttsSpeedRate;
        const time = Date.now() * 0.001;

        // Blinking
        if (Math.random() < 0.015 && !this.eyeBlinking) {
            this.setBlinking(true);
            setTimeout(() => this.setBlinking(false), 120);
        }

        const breathX = Math.sin(time * 2.2) * 0.012;

        if (this.useGLB && this.glbModel) {
            for (let jointName in this.targetRotationsGLB) {
                const bone = this.glbBones[jointName];
                if (bone) {
                    let rx = this.targetRotationsGLB[jointName].x;
                    let ry = this.targetRotationsGLB[jointName].y;
                    let rz = this.targetRotationsGLB[jointName].z;

                    if (jointName === 'Head') {
                        if (this.currentGestureState === 'yes') {
                            rx += Math.sin(time * 11) * 0.12;
                        } else if (this.currentGestureState === 'no') {
                            ry += Math.sin(time * 11) * 0.16;
                        } else if (this.currentGestureState === 'emergency') {
                            rx += Math.sin(time * 14) * 0.05;
                            ry += Math.cos(time * 14) * 0.05;
                        }
                    }

                    if (jointName === 'Spine' || jointName === 'Spine1') {
                        rx += breathX * 0.45;
                    }

                    const targetQ = new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz));
                    bone.quaternion.slerp(targetQ, rate);
                }
            }

            this.applyGLBFingerBends(rate);

            // Mouth flaps and facial morph targets blending
            if (this.glbHeadMesh && this.glbHeadMesh.morphTargetInfluences) {
                const openIdx = this.glbHeadMesh.morphTargetDictionary['mouthOpen'] || 
                               this.glbHeadMesh.morphTargetDictionary['jawOpen'] || 
                               this.glbHeadMesh.morphTargetDictionary['viseme_O'];
                if (openIdx !== undefined) {
                    if (window.speechSynthesis && window.speechSynthesis.speaking) {
                        const targetFlap = Math.abs(Math.sin(Date.now() * 0.025)) * 0.85;
                        this.glbHeadMesh.morphTargetInfluences[openIdx] = THREE.MathUtils.lerp(this.glbHeadMesh.morphTargetInfluences[openIdx], targetFlap, 0.22);
                    } else {
                        this.glbHeadMesh.morphTargetInfluences[openIdx] = THREE.MathUtils.lerp(this.glbHeadMesh.morphTargetInfluences[openIdx], 0.0, 0.22);
                    }
                }

                const smileL = this.glbHeadMesh.morphTargetDictionary['mouthSmileLeft'] || this.glbHeadMesh.morphTargetDictionary['mouthSmile_L'];
                const smileR = this.glbHeadMesh.morphTargetDictionary['mouthSmileRight'] || this.glbHeadMesh.morphTargetDictionary['mouthSmile_R'];
                const browUp = this.glbHeadMesh.morphTargetDictionary['browInnerUp'] || this.glbHeadMesh.morphTargetDictionary['browOuterUp_L'];

                let targetSmile = 0.0;
                let targetBrow = 0.0;

                if (this.currentGestureState === 'hello' || this.currentGestureState === 'thank_you') {
                    targetSmile = 0.65;
                } else if (this.currentGestureState === 'help') {
                    targetBrow = 0.45;
                } else if (this.currentGestureState === 'emergency') {
                    targetBrow = 0.75;
                }

                if (smileL !== undefined) this.glbHeadMesh.morphTargetInfluences[smileL] = THREE.MathUtils.lerp(this.glbHeadMesh.morphTargetInfluences[smileL], targetSmile, 0.08);
                if (smileR !== undefined) this.glbHeadMesh.morphTargetInfluences[smileR] = THREE.MathUtils.lerp(this.glbHeadMesh.morphTargetInfluences[smileR], targetSmile, 0.08);
                if (browUp !== undefined) this.glbHeadMesh.morphTargetInfluences[browUp] = THREE.MathUtils.lerp(this.glbHeadMesh.morphTargetInfluences[browUp], targetBrow, 0.08);
            }
        } else {
            if (this.joints.holoOuter) {
                this.joints.holoOuter.rotation.z += 0.015;
                this.joints.holoOuter.position.y = 0.5 + Math.sin(time * 2.2) * 0.04;
            }
            if (this.joints.holoInner) {
                this.joints.holoInner.rotation.z -= 0.02;
                this.joints.holoInner.position.y = 0.5 - Math.sin(time * 2.2) * 0.025;
            }
            if (this.joints.holoCore) {
                this.joints.holoCore.rotation.x += 0.015;
                this.joints.holoCore.rotation.y += 0.025;
                this.joints.holoCore.scale.setScalar(1.0 + Math.sin(time * 4) * 0.08);
            }
        }

        // Camera Dynamic auto-zoom when active signing
        if (this.camera) {
            const baseZ = 2.1;
            const targetZ = this.currentGestureState !== 'default' ? 1.68 : 2.1;
            this.camera.position.z = THREE.MathUtils.lerp(this.camera.position.z, targetZ, rate);
            
            const baseY = 1.35;
            const targetY = this.currentGestureState !== 'default' ? 1.22 : 1.35;
            this.camera.position.y = THREE.MathUtils.lerp(this.camera.position.y, targetY, rate);
        }
    },

    applyGLBFingerBends(rate) {
        const gesture = this.currentGestureState;
        let bends = { thumb: 0.3, index: 0.3, middle: 0.3, ring: 0.3, pinky: 0.3 };

        if (gesture === 'yes' || gesture === 'sorry' || gesture === 'emergency') {
            bends = { thumb: 1.1, index: 1.3, middle: 1.3, ring: 1.3, pinky: 1.3 };
        } else if (gesture === 'no') {
            bends = { thumb: 1.1, index: 0, middle: 0, ring: 1.3, pinky: 1.3 };
        } else if (gesture === 'help') {
            bends = { thumb: 0, index: 1.3, middle: 1.3, ring: 1.3, pinky: 1.3 };
        } else if (gesture === 'water') {
            bends = { thumb: 1.0, index: 0, middle: 0, ring: 0, pinky: 1.3 };
        } else if (gesture === 'food') {
            bends = { thumb: 0.6, index: 0.6, middle: 0.6, ring: 0.6, pinky: 0.6 };
        } else if (gesture === 'ok') {
            bends = { thumb: 0.7, index: 0.7, middle: 0, ring: 0, pinky: 0 };
        } else if (gesture === 'hello' || gesture === 'hi' || gesture === 'thank_you' || gesture === 'please' || gesture === 'fine' || gesture === 'stop' || gesture === 'good_morning' || gesture === 'good_evening' || gesture === 'how_are_you') {
            bends = { thumb: 0, index: 0, middle: 0, ring: 0, pinky: 0 };
        }

        const sides = ['LeftHand', 'RightHand'];
        sides.forEach(prefix => {
            for (let name in bends) {
                const angle = bends[name];
                const bone1 = this.glbBones[`${prefix}${name.charAt(0).toUpperCase() + name.slice(1)}1`];
                const bone2 = this.glbBones[`${prefix}${name.charAt(0).toUpperCase() + name.slice(1)}2`];
                const bone3 = this.glbBones[`${prefix}${name.charAt(0).toUpperCase() + name.slice(1)}3`];

                const targetQ = new THREE.Quaternion().setFromEuler(new THREE.Euler(angle, 0, 0));

                if (bone1) bone1.quaternion.slerp(targetQ, rate);
                if (bone2) bone2.quaternion.slerp(targetQ, rate);
                if (bone3) bone3.quaternion.slerp(targetQ, rate);
            }
        });
    },

    animateToPreset(poseKey) {
        this.currentGestureState = poseKey;

        const glbTarget = this.glbPresets[poseKey] || this.glbPresets['default'];
        for (let j in glbTarget) {
            this.targetRotationsGLB[j] = glbTarget[j];
        }

        const overlay = document.getElementById('tts-avatar-status');
        if (overlay) {
            const modeName = this.useGLB ? "GLB RIG" : "HOLOGRAM CORE";
            overlay.textContent = `${modeName}: ${poseKey.toUpperCase().replace('_', ' ')}`;
            overlay.style.color = "var(--accent-cyan)";
        }
    },

    handleResize() {
        if (!this.isInitialized || !this.canvas) return;
        const w = this.canvas.clientWidth;
        const h = this.canvas.clientHeight;
        this.camera.aspect = w / h;
        this.camera.updateProjectionMatrix();
        this.renderer.setSize(w, h, false);
    }
};"""

    modified_content = content[:start_idx] + threejs_avatar_code + content[end_idx:]

    # Replace Demo user credentials inside script files
    modified_content = modified_content.replace('"Demo Professor"', '"Authorized Presenter"')
    modified_content = modified_content.replace('"faculty@university.edu"', '"presenter@signvision.ai"')
    modified_content = modified_content.replace('name: "Demo Professor"', 'name: "Authorized Presenter"')
    modified_content = modified_content.replace('email: "faculty@university.edu"', 'email: "presenter@signvision.ai"')

    with open(filepath, 'w', encoding='utf-8') as f:
        f.write(modified_content)
    print(f"SUCCESS: {filepath} updated successfully.")
    return True

# 2. Update index.html demo elements
def patch_index_html():
    path = r"c:\Users\USER\Desktop\PDD\index.html"
    print("Patching index.html demo strings...")
    with open(path, 'r', encoding='utf-8') as f:
        content = f.read()

    content = content.replace('value="Demo Professor"', 'value="Authorized Presenter"')
    content = content.replace('value="faculty@university.edu"', 'value="presenter@signvision.ai"')
    content = content.replace('Demo Professor', 'Authorized Presenter')
    content = content.replace('faculty@university.edu', 'presenter@signvision.ai')

    with open(path, 'w', encoding='utf-8') as f:
        f.write(content)
    print("SUCCESS: index.html updated.")

# 3. Update backend/server.js demo elements
def patch_server_js():
    path = r"c:\Users\USER\Desktop\PDD\backend\server.js"
    print("Patching backend/server.js demo strings...")
    if not os.path.exists(path):
        print("backend/server.js missing.")
        return
    with open(path, 'r', encoding='utf-8') as f:
        content = f.read()

    content = content.replace('name: "Demo Professor"', 'name: "Authorized Presenter"')
    content = content.replace('email: "faculty@university.edu"', 'email: "presenter@signvision.ai"')

    with open(path, 'w', encoding='utf-8') as f:
        f.write(content)
    print("SUCCESS: backend/server.js updated.")

# Apply all patches
success1 = apply_threejs_patch(r"c:\Users\USER\Desktop\PDD\js\script.js")
success2 = apply_threejs_patch(r"c:\Users\USER\Desktop\PDD\script.js")
patch_index_html()
patch_server_js()

if success1 and success2:
    print("THREEJS 3D AVATAR SYSTEM ACTIVE.")
else:
    print("THREEJS PATCH FAILURE.")
