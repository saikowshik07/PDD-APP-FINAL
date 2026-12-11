import os

def apply_patch(filepath):
    print(f"Patching {filepath}...")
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

    new_avatar_code = """const avatarRenderer = {
    canvas: null,
    ctx: null,
    animationLoopId: null,
    isInitialized: false,
    useGLB: false,
    eyeBlinking: false,
    eyeOpenness: 1.0,
    blinkActive: false,
    blinkDirection: -1,
    mouthOpenness: 0,
    currentGestureState: 'default',
    interpolationRate: 0.12,
    torsoTilt: 0,
    shoulderDrop: 0,
    zoomLevel: 1.0,
    photoModeWeight: 1.0,

    images: {
        'default': 'avatar_rest_pose.png',
        'hello': 'avatar_hello.png',
        'hi': 'avatar_hello.png',
        'thank_you': 'avatar_thank_you.png',
        'help': 'avatar_help.png'
    },
    loadedImages: {},

    currentPose: {
        leftShoulder: 1.0,
        leftElbow: -1.5,
        leftWrist: -0.2,
        leftFingers: { thumb: 0.3, index: 0.3, middle: 0.3, ring: 0.3, pinky: 0.3 },
        rightShoulder: 2.14,
        rightElbow: 1.5,
        rightWrist: 0.2,
        rightFingers: { thumb: 0.3, index: 0.3, middle: 0.3, ring: 0.3, pinky: 0.3 },
        headTilt: 0,
        headYOffset: 0
    },

    presets: {
        'default': {
            leftShoulder: 1.0, leftElbow: -1.5, leftWrist: -0.2,
            leftFingers: { thumb: 0.3, index: 0.3, middle: 0.3, ring: 0.3, pinky: 0.3 },
            rightShoulder: 2.14, rightElbow: 1.5, rightWrist: 0.2,
            rightFingers: { thumb: 0.3, index: 0.3, middle: 0.3, ring: 0.3, pinky: 0.3 },
            headTilt: 0, headYOffset: 0
        },
        'hello': {
            leftShoulder: 1.0, leftElbow: -1.5, leftWrist: -0.2,
            leftFingers: { thumb: 0.3, index: 0.3, middle: 0.3, ring: 0.3, pinky: 0.3 },
            rightShoulder: -1.8, rightElbow: 0.5, rightWrist: -0.2,
            rightFingers: { thumb: 0, index: 0, middle: 0, ring: 0, pinky: 0 },
            headTilt: -0.05, headYOffset: 0
        },
        'hi': {
            leftShoulder: 1.0, leftElbow: -1.5, leftWrist: -0.2,
            leftFingers: { thumb: 0.3, index: 0.3, middle: 0.3, ring: 0.3, pinky: 0.3 },
            rightShoulder: -1.8, rightElbow: 0.5, rightWrist: -0.2,
            rightFingers: { thumb: 0, index: 0, middle: 0, ring: 0, pinky: 0 },
            headTilt: -0.05, headYOffset: 0
        },
        'thank_you': {
            leftShoulder: 1.0, leftElbow: -1.5, leftWrist: -0.2,
            leftFingers: { thumb: 0.3, index: 0.3, middle: 0.3, ring: 0.3, pinky: 0.3 },
            rightShoulder: -2.1, rightElbow: -0.9, rightWrist: -0.2,
            rightFingers: { thumb: 0, index: 0, middle: 0, ring: 0, pinky: 0 },
            headTilt: 0.08, headYOffset: 3
        },
        'help': {
            leftShoulder: 0.8, leftElbow: -1.38, leftWrist: -0.2,
            leftFingers: { thumb: 0, index: 0, middle: 0, ring: 0, pinky: 0 },
            rightShoulder: 2.5, rightElbow: 1.43, rightWrist: 0.2,
            rightFingers: { thumb: 0.0, index: 1.0, middle: 1.0, ring: 1.0, pinky: 1.0 },
            headTilt: 0.05, headYOffset: 2
        },
        'emergency': {
            leftShoulder: -0.5, leftElbow: -2.07, leftWrist: -0.2,
            leftFingers: { thumb: 0.2, index: 0.2, middle: 0.2, ring: 0.2, pinky: 0.2 },
            rightShoulder: -2.64, rightElbow: 2.07, rightWrist: 0.2,
            rightFingers: { thumb: 0.2, index: 0.2, middle: 0.2, ring: 0.2, pinky: 0.2 },
            headTilt: 0.0, headYOffset: -2
        },
        'food': {
            leftShoulder: 1.0, leftElbow: -1.5, leftWrist: -0.2,
            leftFingers: { thumb: 0.3, index: 0.3, middle: 0.3, ring: 0.3, pinky: 0.3 },
            rightShoulder: -2.2, rightElbow: -0.9, rightWrist: -0.3,
            rightFingers: { thumb: 0.85, index: 0.85, middle: 0.85, ring: 0.85, pinky: 0.85 },
            headTilt: -0.05, headYOffset: 2
        },
        'water': {
            leftShoulder: 1.0, leftElbow: -1.5, leftWrist: -0.2,
            leftFingers: { thumb: 0.3, index: 0.3, middle: 0.3, ring: 0.3, pinky: 0.3 },
            rightShoulder: -2.1, rightElbow: -0.9, rightWrist: -0.2,
            rightFingers: { thumb: 1.0, index: 0.0, middle: 0.0, ring: 0.0, pinky: 1.0 },
            headTilt: -0.05, headYOffset: 2
        },
        'good_morning': {
            leftShoulder: 1.0, leftElbow: -1.3, leftWrist: -0.2,
            leftFingers: { thumb: 0.3, index: 0.3, middle: 0.3, ring: 0.3, pinky: 0.3 },
            rightShoulder: -1.8, rightElbow: -1.2, rightWrist: 0.0,
            rightFingers: { thumb: 0, index: 0, middle: 0, ring: 0, pinky: 0 },
            headTilt: 0.05, headYOffset: 0
        },
        'how_are_you': {
            leftShoulder: 0.6, leftElbow: -1.5, leftWrist: -0.2,
            leftFingers: { thumb: 0.5, index: 0.5, middle: 0.5, ring: 0.5, pinky: 0.5 },
            rightShoulder: 2.54, rightElbow: 1.5, rightWrist: 0.2,
            rightFingers: { thumb: 0.5, index: 0.5, middle: 0.5, ring: 0.5, pinky: 0.5 },
            headTilt: 0.05, headYOffset: 0
        },
        'my_name_is': {
            leftShoulder: 0.8, leftElbow: -1.5, leftWrist: -0.2,
            leftFingers: { thumb: 0.8, index: 0, middle: 0, ring: 0.8, pinky: 0.8 },
            rightShoulder: 2.34, rightElbow: 1.5, rightWrist: 0.2,
            rightFingers: { thumb: 0.8, index: 0, middle: 0, ring: 0.8, pinky: 0.8 },
            headTilt: 0.05, headYOffset: 0
        },
        'yes': {
            leftShoulder: 1.0, leftElbow: -1.5, leftWrist: -0.2,
            leftFingers: { thumb: 0.3, index: 0.3, middle: 0.3, ring: 0.3, pinky: 0.3 },
            rightShoulder: -1.8, rightElbow: 0.8, rightWrist: 0,
            rightFingers: { thumb: 1.0, index: 1.0, middle: 1.0, ring: 1.0, pinky: 1.0 },
            headTilt: 0.05, headYOffset: 0
        },
        'no': {
            leftShoulder: 1.0, leftElbow: -1.5, leftWrist: -0.2,
            leftFingers: { thumb: 0.3, index: 0.3, middle: 0.3, ring: 0.3, pinky: 0.3 },
            rightShoulder: -1.8, rightElbow: 0.8, rightWrist: 0,
            rightFingers: { thumb: 0.2, index: 0.0, middle: 0.0, ring: 1.0, pinky: 1.0 },
            headTilt: 0.05, headYOffset: 0
        },
        'stop': {
            leftShoulder: 1.0, leftElbow: -1.5, leftWrist: -0.2,
            leftFingers: { thumb: 0.3, index: 0.3, middle: 0.3, ring: 0.3, pinky: 0.3 },
            rightShoulder: -1.9, rightElbow: 0.2, rightWrist: -0.1,
            rightFingers: { thumb: 0, index: 0, middle: 0, ring: 0, pinky: 0 },
            headTilt: -0.05, headYOffset: 0
        },
        'ok': {
            leftShoulder: 1.0, leftElbow: -1.5, leftWrist: -0.2,
            leftFingers: { thumb: 0.3, index: 0.3, middle: 0.3, ring: 0.3, pinky: 0.3 },
            rightShoulder: -1.9, rightElbow: 0.4, rightWrist: -0.2,
            rightFingers: { thumb: 0.6, index: 0.6, middle: 0, ring: 0, pinky: 0 },
            headTilt: 0.05, headYOffset: 0
        },
        'fine': {
            leftShoulder: 1.0, leftElbow: -1.5, leftWrist: -0.2,
            leftFingers: { thumb: 0.3, index: 0.3, middle: 0.3, ring: 0.3, pinky: 0.3 },
            rightShoulder: -2.1, rightElbow: -0.8, rightWrist: -0.1,
            rightFingers: { thumb: 0, index: 0, middle: 0, ring: 0, pinky: 0 },
            headTilt: 0.05, headYOffset: 1
        },
        'please': {
            leftShoulder: 1.0, leftElbow: -1.5, leftWrist: -0.2,
            leftFingers: { thumb: 0.3, index: 0.3, middle: 0.3, ring: 0.3, pinky: 0.3 },
            rightShoulder: -2.1, rightElbow: -0.8, rightWrist: -0.2,
            rightFingers: { thumb: 0, index: 0, middle: 0, ring: 0, pinky: 0 },
            headTilt: 0.05, headYOffset: 2
        },
        'sorry': {
            leftShoulder: 1.0, leftElbow: -1.5, leftWrist: -0.2,
            leftFingers: { thumb: 0.3, index: 0.3, middle: 0.3, ring: 0.3, pinky: 0.3 },
            rightShoulder: -2.1, rightElbow: -0.8, rightWrist: -0.2,
            rightFingers: { thumb: 1.0, index: 1.0, middle: 1.0, ring: 1.0, pinky: 1.0 },
            headTilt: 0.08, headYOffset: 3
        },
        'good_night': {
            leftShoulder: 1.0, leftElbow: -1.5, leftWrist: -0.2,
            leftFingers: { thumb: 0.3, index: 0.3, middle: 0.3, ring: 0.3, pinky: 0.3 },
            rightShoulder: -1.6, rightElbow: 1.0, rightWrist: 0.3,
            rightFingers: { thumb: 0.8, index: 0.8, middle: 0.8, ring: 0.8, pinky: 0.8 },
            headTilt: -0.08, headYOffset: 4
        },
        'love': {
            leftShoulder: 1.0, leftElbow: -1.5, leftWrist: -0.2,
            leftFingers: { thumb: 0.3, index: 0.3, middle: 0.3, ring: 0.3, pinky: 0.3 },
            rightShoulder: -1.9, rightElbow: 0.4, rightWrist: -0.2,
            rightFingers: { thumb: 0.0, index: 0.0, middle: 1.0, ring: 1.0, pinky: 0.0 },
            headTilt: 0.05, headYOffset: 0
        },
        'friend': {
            leftShoulder: -1.9, leftElbow: 0.4, leftWrist: 0.2,
            leftFingers: { thumb: 0.8, index: 0, middle: 1.0, ring: 1.0, pinky: 1.0 },
            rightShoulder: -1.9, rightElbow: 0.4, rightWrist: -0.2,
            rightFingers: { thumb: 0.8, index: 0, middle: 1.0, ring: 1.0, pinky: 1.0 },
            headTilt: 0.05, headYOffset: 0
        },
        'need_doctor': {
            leftShoulder: -1.6, leftElbow: 0.8, leftWrist: 0.1,
            leftFingers: { thumb: 0, index: 0, middle: 0, ring: 0, pinky: 0 },
            rightShoulder: -2.1, rightElbow: -0.6, rightWrist: -0.3,
            rightFingers: { thumb: 0, index: 0, middle: 0, ring: 0, pinky: 0 },
            headTilt: 0.05, headYOffset: 2
        },
        'call_police': {
            leftShoulder: 1.0, leftElbow: -1.5, leftWrist: -0.2,
            leftFingers: { thumb: 0.3, index: 0.3, middle: 0.3, ring: 0.3, pinky: 0.3 },
            rightShoulder: -2.4, rightElbow: -0.9, rightWrist: -0.5,
            rightFingers: { thumb: 0, index: 1.0, middle: 1.0, ring: 1.0, pinky: 0 },
            headTilt: -0.1, headYOffset: -1
        },
        'good_evening': {
            leftShoulder: 1.0, leftElbow: -1.4, leftWrist: -0.2,
            leftFingers: { thumb: 0.3, index: 0.3, middle: 0.3, ring: 0.3, pinky: 0.3 },
            rightShoulder: -1.5, rightElbow: -0.8, rightWrist: 0.1,
            rightFingers: { thumb: 0, index: 0, middle: 0, ring: 0, pinky: 0 },
            headTilt: 0.03, headYOffset: 1
        },
        'hospital': {
            leftShoulder: 1.1, leftElbow: -1.2, leftWrist: -0.1,
            leftFingers: { thumb: 0, index: 0, middle: 0, ring: 0, pinky: 0 },
            rightShoulder: -2.3, rightElbow: -1.1, rightWrist: -0.3,
            rightFingers: { thumb: 0, index: 0, middle: 0, ring: 0, pinky: 0 },
            headTilt: 0.05, headYOffset: 0
        },
        'doctor': {
            leftShoulder: -1.6, leftElbow: 0.8, leftWrist: 0.1,
            leftFingers: { thumb: 0, index: 0, middle: 0, ring: 0, pinky: 0 },
            rightShoulder: -2.1, rightElbow: -0.6, rightWrist: -0.3,
            rightFingers: { thumb: 0, index: 0, middle: 0, ring: 0, pinky: 0 },
            headTilt: 0.05, headYOffset: 2
        }
    },

    joints: {},

    init(canvasId) {
        const canvas = document.getElementById(canvasId);
        if (!canvas) return;

        this.canvas = canvas;
        this.ctx = canvas.getContext('2d');
        
        this.resize();

        // Preload presenter images
        for (let key in this.images) {
            const img = new Image();
            img.src = this.images[key];
            img.onload = () => {
                this.loadedImages[key] = img;
            };
        }

        this.isInitialized = true;
        this.useGLB = false;

        this.joints = {
            rightWrist: { rotation: { x: 0, y: 0, z: 0 } },
            leftWrist: { rotation: { x: 0, y: 0, z: 0 } }
        };

        const overlay = document.getElementById('tts-avatar-status');
        if (overlay) {
            overlay.textContent = "AI AVATAR: REALISTIC PRESENTER ACTIVE";
            overlay.style.color = "var(--accent-green)";
        }

        if (this.animationLoopId) {
            cancelAnimationFrame(this.animationLoopId);
        }
        this.startRenderLoop();
    },

    resize() {
        if (!this.canvas) return;
        const rect = this.canvas.getBoundingClientRect();
        this.canvas.width = rect.width * window.devicePixelRatio;
        this.canvas.height = rect.height * window.devicePixelRatio;
    },

    startRenderLoop() {
        const render = () => {
            this.updatePhysicsEngine();
            this.draw();
            this.animationLoopId = requestAnimationFrame(render);
        };
        this.animationLoopId = requestAnimationFrame(render);
    },

    updatePhysicsEngine() {
        if (!this.isInitialized) return;

        const baseRate = AppState.ultraDemoMode ? 0.08 : this.interpolationRate;
        const rate = baseRate * AppState.ttsSpeedRate;
        const target = this.presets[this.currentGestureState] || this.presets['default'];

        const smoothLerp = (current, targetVal, r) => {
            const delta = targetVal - current;
            if (Math.abs(delta) < 0.001) return targetVal;
            let dynamicRate = r;
            const distance = Math.abs(delta);
            if (distance > 0.5) {
                dynamicRate = r * 1.35;
            } else if (distance < 0.1) {
                dynamicRate = r * 0.75;
            }
            return current + delta * dynamicRate;
        };

        this.currentPose.leftShoulder = smoothLerp(this.currentPose.leftShoulder, target.leftShoulder, rate);
        this.currentPose.leftElbow = smoothLerp(this.currentPose.leftElbow, target.leftElbow, rate);
        this.currentPose.leftWrist = smoothLerp(this.currentPose.leftWrist, target.leftWrist, rate);
        this.currentPose.rightShoulder = smoothLerp(this.currentPose.rightShoulder, target.rightShoulder, rate);
        this.currentPose.rightElbow = smoothLerp(this.currentPose.rightElbow, target.rightElbow, rate);
        this.currentPose.rightWrist = smoothLerp(this.currentPose.rightWrist, target.rightWrist, rate);
        this.currentPose.headTilt = smoothLerp(this.currentPose.headTilt, target.headTilt, rate);
        this.currentPose.headYOffset = smoothLerp(this.currentPose.headYOffset, target.headYOffset, rate);

        for (let key in this.currentPose.leftFingers) {
            this.currentPose.leftFingers[key] = smoothLerp(this.currentPose.leftFingers[key], target.leftFingers[key], rate);
        }
        for (let key in this.currentPose.rightFingers) {
            this.currentPose.rightFingers[key] = smoothLerp(this.currentPose.rightFingers[key], target.rightFingers[key], rate);
        }

        const leftArmWeight = Math.abs(this.currentPose.leftShoulder - this.presets.default.leftShoulder);
        const rightArmWeight = Math.abs(this.currentPose.rightShoulder - this.presets.default.rightShoulder);
        let targetTilt = 0;
        if (rightArmWeight > leftArmWeight && rightArmWeight > 0.3) {
            targetTilt = -0.05;
        } else if (leftArmWeight > rightArmWeight && leftArmWeight > 0.3) {
            targetTilt = 0.05;
        }
        this.torsoTilt = smoothLerp(this.torsoTilt, targetTilt, 0.1);

        let targetDrop = 0;
        if (this.currentPose.rightShoulder < 0) {
            targetDrop = this.currentPose.rightShoulder * 6;
        }
        this.shoulderDrop = smoothLerp(this.shoulderDrop, targetDrop, 0.1);

        const time = Date.now() * 0.001;

        if (Math.random() < 0.01 && !this.blinkActive) {
            this.blinkActive = true;
            this.blinkDirection = -1;
            this.doubleBlinkChance = Math.random() < 0.35;
        }
        
        if (this.blinkActive) {
            this.eyeOpenness += this.blinkDirection * 0.22;
            if (this.eyeOpenness <= 0) {
                this.eyeOpenness = 0;
                this.blinkDirection = 1;
            } else if (this.eyeOpenness >= 1) {
                this.eyeOpenness = 1.0;
                if (this.doubleBlinkChance) {
                    this.doubleBlinkChance = false;
                    this.blinkDirection = -1;
                } else {
                    this.blinkActive = false;
                }
            }
        } else {
            this.eyeOpenness = 1.0;
        }
        this.eyeBlinking = (this.eyeOpenness < 0.45);

        if (window.speechSynthesis && window.speechSynthesis.speaking) {
            this.mouthOpenness = Math.abs(Math.sin(Date.now() * 0.035)) * 0.85;
        } else {
            this.mouthOpenness = smoothLerp(this.mouthOpenness, 0, 0.2);
        }

        if (this.currentGestureState === 'hello' || this.currentGestureState === 'hi') {
            this.currentPose.rightElbow += Math.sin(time * 16) * 0.12;
            this.currentPose.rightWrist += Math.cos(time * 16) * 0.08;
            this.currentPose.headTilt = Math.sin(time * 4) * 0.04;
            this.mouthOpenness = smoothLerp(this.mouthOpenness, 0.2, 0.15);
        } else if (this.currentGestureState === 'thank_you') {
            this.currentPose.headTilt = 0.08 + Math.sin(time * 6) * 0.03;
            this.mouthOpenness = smoothLerp(this.mouthOpenness, 0.15, 0.15);
        } else if (this.currentGestureState === 'emergency') {
            this.currentPose.rightWrist += Math.sin(time * 30) * 0.12;
            this.currentPose.leftWrist += Math.cos(time * 30) * 0.12;
            this.currentPose.headTilt = Math.sin(time * 24) * 0.06;
            this.mouthOpenness = smoothLerp(this.mouthOpenness, 0.6, 0.2);
            this.eyeOpenness = 1.15;
        } else if (this.currentGestureState === 'yes') {
            this.currentPose.rightWrist += Math.sin(time * 12) * 0.15;
            this.currentPose.headTilt = Math.sin(time * 14) * 0.08;
            this.mouthOpenness = smoothLerp(this.mouthOpenness, 0.2, 0.15);
        } else if (this.currentGestureState === 'no') {
            this.currentPose.headTilt = Math.sin(time * 12) * 0.12;
            this.currentPose.rightFingers.index += Math.sin(time * 20) * 0.25;
            this.currentPose.rightFingers.middle -= Math.sin(time * 20) * 0.25;
            this.mouthOpenness = smoothLerp(this.mouthOpenness, 0.1, 0.15);
        } else if (this.currentGestureState === 'help') {
            this.currentPose.headTilt = -0.05 + Math.sin(time * 4) * 0.02;
            this.mouthOpenness = smoothLerp(this.mouthOpenness, 0.4, 0.25);
        } else if (this.currentGestureState === 'please') {
            this.currentPose.headTilt = 0.05 + Math.sin(time * 5) * 0.03;
            this.mouthOpenness = smoothLerp(this.mouthOpenness, 0.1, 0.10);
        } else if (this.currentGestureState === 'water' || this.currentGestureState === 'food') {
            this.currentPose.headTilt = -0.05 + Math.sin(time * 3) * 0.025;
            this.mouthOpenness = smoothLerp(this.mouthOpenness, 0.25, 0.15);
        } else if (this.currentGestureState === 'default') {
            this.currentPose.headTilt = Math.sin(time * 1.2) * 0.02;
            this.currentPose.rightShoulder = this.presets.default.rightShoulder + Math.sin(time * 1.2) * 0.01;
            this.currentPose.leftShoulder = this.presets.default.leftShoulder + Math.sin(time * 1.2) * -0.01;
            this.currentPose.rightElbow = this.presets.default.rightElbow + Math.sin(time * 1.2) * 0.015;
            this.currentPose.leftElbow = this.presets.default.leftElbow + Math.sin(time * 1.2) * -0.015;
        }
        
        if (this.joints.rightWrist) {
            this.joints.rightWrist.rotation.x = this.currentPose.rightWrist;
        }

        const isSigning = this.currentGestureState !== 'default';
        const targetZoom = isSigning ? 1.24 : 1.0;
        this.zoomLevel = smoothLerp(this.zoomLevel || 1.0, targetZoom, 0.08);

        let targetPhotoWeight = 0.0;
        let activeKey = this.currentGestureState;
        if (activeKey === 'hi') activeKey = 'hello';
        
        if (this.images[activeKey] && this.loadedImages[activeKey]) {
            targetPhotoWeight = 1.0;
        } else {
            targetPhotoWeight = 0.0;
        }
        this.photoModeWeight = smoothLerp(this.photoModeWeight || 1.0, targetPhotoWeight, 0.095);
    },

    draw() {
        if (!this.canvas || !this.ctx) return;
        
        const rect = this.canvas.getBoundingClientRect();
        const w = rect.width;
        const h = rect.height;
        
        if (this.canvas.width !== Math.floor(w * window.devicePixelRatio) || 
            this.canvas.height !== Math.floor(h * window.devicePixelRatio)) {
            this.resize();
        }

        const ctx = this.ctx;
        ctx.save();
        
        const ratio = window.devicePixelRatio;
        ctx.scale(ratio, ratio);

        ctx.translate(w / 2, h * 0.45);
        ctx.scale(this.zoomLevel, this.zoomLevel);
        ctx.translate(-w / 2, -h * 0.45);
        
        const bgGrad = ctx.createRadialGradient(w / 2, h * 0.45, 10, w / 2, h / 2, w * 0.75);
        bgGrad.addColorStop(0, '#191b35');
        bgGrad.addColorStop(0.5, '#0f1021');
        bgGrad.addColorStop(1, '#05060d');
        ctx.fillStyle = bgGrad;
        ctx.fillRect(0, 0, w, h);

        ctx.strokeStyle = 'rgba(0, 240, 255, 0.015)';
        ctx.lineWidth = 1;
        const gridSize = 30;
        for (let x = 0; x < w; x += gridSize) {
            ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
        }
        for (let y = 0; y < h; y += gridSize) {
            ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
        }

        if (this.photoModeWeight > 0.005) {
            ctx.save();
            ctx.globalAlpha = this.photoModeWeight;
            
            let imgKey = this.currentGestureState;
            if (imgKey === 'hi') imgKey = 'hello';
            
            const img = this.loadedImages[imgKey] || this.loadedImages['default'];
            if (img) {
                const imgWidth = w * 1.05;
                const imgHeight = h * 1.05;
                const imgX = (w - imgWidth) / 2;
                const imgY = (h - imgHeight) / 2 + (Math.sin(Date.now() * 0.0022) * 2.5);
                ctx.drawImage(img, imgX, imgY, imgWidth, imgHeight);
            }
            ctx.restore();
        }

        if (this.photoModeWeight < 0.995) {
            ctx.save();
            ctx.globalAlpha = 1.0 - this.photoModeWeight;
            this.drawRealistic2DCharacter(ctx, w, h);
            ctx.restore();
        }

        ctx.restore();
    },

    drawRealistic2DCharacter(ctx, w, h) {
        const time = Date.now() * 0.001;
        const breath = Math.sin(time * 2.2) * 2;

        const torsoX = w / 2;
        const torsoY = h;
        
        const tiltOffsetX = this.torsoTilt * 25;
        const tiltOffsetY = Math.abs(this.torsoTilt) * 4;
        
        const shL_X = torsoX - w * 0.28 + tiltOffsetX;
        const shL_Y = h * 0.70 + breath * 0.4 + tiltOffsetY;
        const shR_X = torsoX + w * 0.28 + tiltOffsetX;
        const shR_Y = h * 0.70 + breath * 0.4 - tiltOffsetY + this.shoulderDrop;
        
        const suitGrad = ctx.createLinearGradient(torsoX - w * 0.25, h * 0.65, torsoX + w * 0.25, h);
        suitGrad.addColorStop(0, '#222744');
        suitGrad.addColorStop(0.3, '#1a1d33');
        suitGrad.addColorStop(1, '#0b0c14');
        ctx.fillStyle = suitGrad;
        
        ctx.beginPath();
        ctx.moveTo(shL_X, shL_Y);
        ctx.bezierCurveTo(torsoX - w * 0.16 + tiltOffsetX, h * 0.61 + breath * 0.2, torsoX + w * 0.16 + tiltOffsetX, h * 0.61 + breath * 0.2, shR_X, shR_Y);
        ctx.lineTo(torsoX + w * 0.32, h);
        ctx.lineTo(torsoX - w * 0.32, h);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = 'rgba(255, 255, 255, 0.02)';
        ctx.beginPath();
        ctx.moveTo(shL_X, shL_Y);
        ctx.bezierCurveTo(torsoX - w * 0.20, shL_Y - 5, torsoX - w * 0.20, shL_Y + 10, torsoX - w * 0.10, h * 0.76);
        ctx.lineTo(torsoX - w * 0.28, h);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = '#f8fafc';
        ctx.beginPath();
        ctx.moveTo(torsoX - 22, h * 0.63 + breath * 0.25);
        ctx.lineTo(torsoX + 22, h * 0.63 + breath * 0.25);
        ctx.lineTo(torsoX, h * 0.74 + breath * 0.35);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = '#991b1b';
        ctx.beginPath();
        ctx.moveTo(torsoX - 5, h * 0.66 + breath * 0.3);
        ctx.lineTo(torsoX + 5, h * 0.66 + breath * 0.3);
        ctx.lineTo(torsoX + 8, h * 0.82);
        ctx.lineTo(torsoX, h * 0.85);
        ctx.lineTo(torsoX - 8, h * 0.82);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = '#1e223b';
        ctx.beginPath();
        ctx.moveTo(torsoX - 22, h * 0.63 + breath * 0.25);
        ctx.lineTo(torsoX - 42, h * 0.72 + breath * 0.3);
        ctx.lineTo(torsoX - 16, h * 0.88);
        ctx.lineTo(torsoX - 5, h * 0.80);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#2b3052';
        ctx.lineWidth = 1.5;
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(torsoX + 22, h * 0.63 + breath * 0.25);
        ctx.lineTo(torsoX + 42, h * 0.72 + breath * 0.3);
        ctx.lineTo(torsoX + 16, h * 0.88);
        ctx.lineTo(torsoX + 5, h * 0.80);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        const neckX = w / 2 + tiltOffsetX * 0.65;
        const neckTopY = h * 0.50 + breath * 0.2;
        const neckBotY = h * 0.64 + breath * 0.25;
        const neckWidthTop = w * 0.095;
        const neckWidthBot = w * 0.125;

        const neckShadowGrad = ctx.createLinearGradient(neckX, neckTopY, neckX, neckBotY);
        neckShadowGrad.addColorStop(0, '#cca08a');
        neckShadowGrad.addColorStop(0.35, '#dcb29d');
        neckShadowGrad.addColorStop(1, '#fbd4c0');

        ctx.fillStyle = neckShadowGrad;
        ctx.beginPath();
        ctx.moveTo(neckX - neckWidthTop / 2, neckTopY);
        ctx.lineTo(neckX + neckWidthTop / 2, neckTopY);
        ctx.lineTo(neckX + neckWidthBot / 2, neckBotY);
        ctx.lineTo(neckX - neckWidthBot / 2, neckBotY);
        ctx.closePath();
        ctx.fill();

        const headX = w / 2 + Math.sin(this.currentPose.headTilt) * 10 + tiltOffsetX * 0.5;
        const headY = h * 0.40 + breath * 0.15 + this.currentPose.headYOffset * 0.2;
        const radiusX = w * 0.115;
        const radiusY = h * 0.145;

        ctx.fillStyle = '#f2c2aa';
        ctx.beginPath();
        ctx.ellipse(headX - radiusX + 2, headY + 5, w * 0.024, h * 0.038, -0.15, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#cca08a';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.ellipse(headX - radiusX + 3, headY + 5, w * 0.012, h * 0.022, -0.15, 0, Math.PI * 2);
        ctx.stroke();

        ctx.beginPath();
        ctx.ellipse(headX + radiusX - 2, headY + 5, w * 0.024, h * 0.038, 0.15, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(headX + radiusX - 3, headY + 5, w * 0.012, h * 0.022, 0.15, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = '#1c1411';
        ctx.beginPath();
        ctx.arc(headX, headY - 12, radiusX + 8, Math.PI, 0);
        ctx.bezierCurveTo(headX + radiusX + 12, headY, headX + radiusX + 10, headY + 28, headX + radiusX * 0.8, headY + 34);
        ctx.quadraticCurveTo(headX, headY + 38, headX - radiusX * 0.8, headY + 34);
        ctx.bezierCurveTo(headX - radiusX - 10, headY + 28, headX - radiusX - 12, headY, headX - radiusX - 8, headY - 12);
        ctx.closePath();
        ctx.fill();

        const faceGrad = ctx.createRadialGradient(headX - 12, headY - 12, 10, headX, headY, radiusY);
        faceGrad.addColorStop(0, '#fff2eb');
        faceGrad.addColorStop(0.7, '#fcd4bf');
        faceGrad.addColorStop(1, '#f2baa2');
        
        ctx.fillStyle = faceGrad;
        ctx.beginPath();
        ctx.ellipse(headX, headY, radiusX, radiusY, this.currentPose.headTilt, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = '#dfa58d';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.ellipse(headX, headY, radiusX, radiusY, this.currentPose.headTilt, Math.PI * 0.25, Math.PI * 0.75);
        ctx.stroke();

        ctx.save();
        ctx.translate(headX, headY);
        ctx.rotate(this.currentPose.headTilt);

        ctx.fillStyle = 'rgba(239, 68, 68, 0.12)';
        ctx.beginPath();
        ctx.ellipse(-radiusX * 0.45, h * 0.025, w * 0.035, h * 0.025, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(radiusX * 0.45, h * 0.025, w * 0.035, h * 0.025, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = '#2d1e18';
        ctx.lineWidth = 2.2;
        ctx.lineCap = 'round';
        
        ctx.beginPath();
        ctx.moveTo(-w * 0.065, -h * 0.045);
        ctx.quadraticCurveTo(-w * 0.045, -h * 0.048, -w * 0.022, -h * 0.038);
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(w * 0.065, -h * 0.045);
        ctx.quadraticCurveTo(w * 0.045, -h * 0.048, w * 0.022, -h * 0.038);
        ctx.stroke();

        const eyeOffset = w * 0.042;
        const eyeY = -h * 0.015;
        const eyeW = w * 0.022;
        const eyeH = h * 0.012;

        const drawEye = (cX, cY) => {
            ctx.save();
            ctx.beginPath();
            ctx.moveTo(cX - eyeW, cY);
            ctx.quadraticCurveTo(cX, cY - eyeH * this.eyeOpenness, cX + eyeW, cY);
            ctx.quadraticCurveTo(cX, cY + eyeH * this.eyeOpenness, cX - eyeW, cY);
            ctx.closePath();
            ctx.clip();

            ctx.fillStyle = '#fcfcfc';
            ctx.beginPath();
            ctx.moveTo(cX - eyeW, cY);
            ctx.quadraticCurveTo(cX, cY - eyeH, cX + eyeW, cY);
            ctx.quadraticCurveTo(cX, cY + eyeH, cX - eyeW, cY);
            ctx.closePath();
            ctx.fill();

            const irisGrad = ctx.createRadialGradient(cX, cY, 1, cX, cY, eyeW * 0.55);
            irisGrad.addColorStop(0, '#2d5f85');
            irisGrad.addColorStop(0.7, '#1b3b54');
            irisGrad.addColorStop(1, '#0e2030');
            ctx.fillStyle = irisGrad;
            ctx.beginPath();
            ctx.arc(cX, cY, eyeW * 0.58, 0, Math.PI * 2);
            ctx.fill();

            ctx.fillStyle = '#05070a';
            ctx.beginPath();
            ctx.arc(cX, cY, eyeW * 0.28, 0, Math.PI * 2);
            ctx.fill();

            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            ctx.arc(cX - 1.2, cY - 1.2, 0.9, 0, Math.PI * 2);
            ctx.fill();
            ctx.beginPath();
            ctx.arc(cX + 1.2, cY + 1.2, 0.4, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();

            ctx.strokeStyle = 'rgba(0, 0, 0, 0.15)';
            ctx.lineWidth = 1.0;
            ctx.beginPath();
            ctx.moveTo(cX - eyeW - 1, cY - 3);
            ctx.quadraticCurveTo(cX, cY - eyeH * this.eyeOpenness - 4, cX + eyeW + 1, cY - 3);
            ctx.stroke();

            ctx.strokeStyle = '#1a0e0a';
            ctx.lineWidth = 2.2;
            ctx.beginPath();
            ctx.moveTo(cX - eyeW, cY);
            ctx.quadraticCurveTo(cX, cY - eyeH * this.eyeOpenness, cX + eyeW, cY);
            ctx.stroke();
        };

        drawEye(-eyeOffset, eyeY);
        drawEye(eyeOffset, eyeY);

        const noseY = h * 0.012;
        ctx.strokeStyle = 'rgba(218, 143, 116, 0.45)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(-1.5, eyeY + 2);
        ctx.lineTo(-2.5, noseY);
        ctx.quadraticCurveTo(0, noseY + 2.5, 2.5, noseY);
        ctx.stroke();
        
        ctx.fillStyle = 'rgba(185, 107, 79, 0.5)';
        ctx.beginPath();
        ctx.arc(-2, noseY, 1, 0, Math.PI * 2);
        ctx.arc(2, noseY, 1, 0, Math.PI * 2);
        ctx.fill();

        const mouthY = h * 0.052;
        if (this.mouthOpenness > 0.05) {
            ctx.fillStyle = '#4c1212';
            ctx.beginPath();
            ctx.ellipse(0, mouthY + 1, w * 0.018, h * 0.004 + this.mouthOpenness * 6, 0, 0, Math.PI * 2);
            ctx.fill();

            ctx.fillStyle = '#f8fafc';
            ctx.beginPath();
            ctx.ellipse(0, mouthY - 1.5, w * 0.014, h * 0.0015, 0, 0, Math.PI * 2);
            ctx.fill();
        }

        ctx.fillStyle = '#c95959';
        ctx.beginPath();
        ctx.moveTo(-11, mouthY);
        ctx.bezierCurveTo(-6, mouthY - 2.8, -2, mouthY - 3, 0, mouthY - 1);
        ctx.bezierCurveTo(2, mouthY - 3, 6, mouthY - 2.8, 11, mouthY);
        ctx.bezierCurveTo(5, mouthY - 0.5, -5, mouthY - 0.5, -11, mouthY);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = '#dc6f6f';
        const lowerLipOffsetY = this.mouthOpenness * 4.5;
        ctx.beginPath();
        ctx.moveTo(-11.5, mouthY);
        ctx.bezierCurveTo(-5, mouthY + 1.2, 5, mouthY + 1.2, 11.5, mouthY);
        ctx.bezierCurveTo(6, mouthY + 4.5 + lowerLipOffsetY, -6, mouthY + 4.5 + lowerLipOffsetY, -11.5, mouthY);
        ctx.closePath();
        ctx.fill();

        ctx.strokeStyle = 'rgba(255, 255, 255, 0.4)';
        ctx.lineWidth = 1.0;
        ctx.beginPath();
        ctx.moveTo(-4, mouthY + 2.5 + lowerLipOffsetY * 0.5);
        ctx.lineTo(4, mouthY + 2.5 + lowerLipOffsetY * 0.5);
        ctx.stroke();

        const hairGrad = ctx.createLinearGradient(0, -radiusY - 8, 0, -10);
        hairGrad.addColorStop(0, '#422f28');
        hairGrad.addColorStop(0.5, '#261b17');
        hairGrad.addColorStop(1, '#130c0a');
        ctx.fillStyle = hairGrad;

        ctx.beginPath();
        ctx.arc(0, -12, radiusX + 3, Math.PI, 0);
        ctx.lineTo(radiusX + 3, -radiusY * 0.3);
        ctx.quadraticCurveTo(radiusX * 0.8, -radiusY * 0.5, radiusX * 0.6, -radiusY * 0.6);
        ctx.quadraticCurveTo(radiusX * 0.2, -radiusY * 0.72, -radiusX * 0.2, -radiusY * 0.68);
        ctx.quadraticCurveTo(-radiusX * 0.7, -radiusY * 0.5, -radiusX - 3, -radiusY * 0.3);
        ctx.closePath();
        ctx.fill();

        ctx.strokeStyle = '#5a453b';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(0, -14, radiusX - 2, Math.PI * 1.1, Math.PI * 1.9);
        ctx.stroke();

        ctx.restore();

        const L_upper = w * 0.17;
        const L_fore = w * 0.155;

        const shoulderL_X = torsoX - w * 0.25 + tiltOffsetX;
        const shoulderL_Y = h * 0.70 + breath * 0.5 + tiltOffsetY;
        const elbowL_X = shoulderL_X + L_upper * Math.cos(this.currentPose.leftShoulder);
        const elbowL_Y = shoulderL_Y + L_upper * Math.sin(this.currentPose.leftShoulder);
        const raw_wristL_X = elbowL_X + L_fore * Math.cos(this.currentPose.leftShoulder + this.currentPose.leftElbow);
        const raw_wristL_Y = elbowL_Y + L_fore * Math.sin(this.currentPose.leftShoulder + this.currentPose.leftElbow);
        const wristL_X = Math.max(50, Math.min(w - 50, raw_wristL_X));
        const wristL_Y = Math.max(80, Math.min(h - 80, raw_wristL_Y));

        const shoulderR_X = torsoX + w * 0.25 + tiltOffsetX;
        const shoulderR_Y = h * 0.70 + breath * 0.5 - tiltOffsetY + this.shoulderDrop;
        const elbowR_X = shoulderR_X + L_upper * Math.cos(this.currentPose.rightShoulder);
        const elbowR_Y = shoulderR_Y + L_upper * Math.sin(this.currentPose.rightShoulder);
        let wristRotR = this.joints.rightWrist ? this.joints.rightWrist.rotation.x : this.currentPose.rightWrist;
        const raw_wristR_X = elbowR_X + L_fore * Math.cos(this.currentPose.rightShoulder + this.currentPose.rightElbow);
        const raw_wristR_Y = elbowR_Y + L_fore * Math.sin(this.currentPose.rightShoulder + this.currentPose.rightElbow);
        const wristR_X = Math.max(50, Math.min(w - 50, raw_wristR_X));
        const wristR_Y = Math.max(80, Math.min(h - 80, raw_wristR_Y));

        const sleeveGradL = ctx.createLinearGradient(shoulderL_X, shoulderL_Y, wristL_X, wristL_Y);
        sleeveGradL.addColorStop(0, '#2d3356');
        sleeveGradL.addColorStop(1, '#1b1d31');
        
        this.drawSegment(ctx, shoulderL_X, shoulderL_Y, elbowL_X, elbowL_Y, w * 0.052, sleeveGradL);
        this.drawSegment(ctx, elbowL_X, elbowL_Y, wristL_X, wristL_Y, w * 0.043, sleeveGradL);
        this.drawCuffAndHand(ctx, wristL_X, wristL_Y, this.currentPose.leftShoulder + this.currentPose.leftElbow + this.currentPose.leftWrist, this.currentPose.leftFingers, w, h, false);

        const sleeveGradR = ctx.createLinearGradient(shoulderR_X, shoulderR_Y, wristR_X, wristR_Y);
        sleeveGradR.addColorStop(0, '#2d3356');
        sleeveGradR.addColorStop(1, '#1b1d31');

        this.drawSegment(ctx, shoulderR_X, shoulderR_Y, elbowR_X, elbowR_Y, w * 0.052, sleeveGradR);
        this.drawSegment(ctx, elbowR_X, elbowR_Y, wristR_X, wristR_Y, w * 0.043, sleeveGradR);
        this.drawCuffAndHand(ctx, wristR_X, wristR_Y, this.currentPose.rightShoulder + this.currentPose.rightElbow + wristRotR, this.currentPose.rightFingers, w, h, true);
    },

    drawSegment(ctx, x1, y1, x2, y2, thickness, color) {
        ctx.strokeStyle = color;
        ctx.lineWidth = thickness;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
    },

    drawCuffAndHand(ctx, wristX, wristY, handAngle, fingersCurl, w, h, isRightHand) {
        const bodyStyle = getComputedStyle(document.body);
        const neonColor = isRightHand ? 
            (bodyStyle.getPropertyValue('--accent-cyan').trim() || '#00ffcc') : 
            (bodyStyle.getPropertyValue('--accent-purple').trim() || '#7000ff');

        const isUltra = AppState.ultraDemoMode;
        const scaleFactor = 1.75;
        const palmRadius = w * 0.058;
        
        const handX = wristX + Math.cos(handAngle) * 6;
        const handY = wristY + Math.sin(handAngle) * 6;

        const fingerNames = ['thumb', 'index', 'middle', 'ring', 'pinky'];
        const fingerLengths = {
            thumb: w * 0.038 * scaleFactor,
            index: w * 0.052 * scaleFactor,
            middle: w * 0.058 * scaleFactor,
            ring: w * 0.052 * scaleFactor,
            pinky: w * 0.044 * scaleFactor
        };

        const spreadScale = isUltra ? 1.3 : 1.15;
        const spreads = isRightHand ? 
            [-1.15, -0.32, -0.06, 0.18, 0.44].map(s => s * spreadScale) : 
            [1.15, 0.32, 0.06, -0.18, -0.44].map(s => s * spreadScale);

        const coords = fingerNames.map((name, i) => {
            const curl = fingersCurl[name];
            const length = fingerLengths[name];
            const spread = spreads[i];
            
            const seg1Len = length * 0.58 * (1 - curl * 0.5);
            const seg2Len = length * 0.42 * (1 - curl * 0.8);
            
            const baseAngle = handAngle + spread * 0.65 * (1 - curl * 0.4);
            const baseX = handX + Math.cos(baseAngle) * (palmRadius * 0.8);
            const baseY = handY + Math.sin(baseAngle) * (palmRadius * 0.8);
            
            const jAngle = handAngle + spread * (1 - curl * 0.4);
            const jointX = baseX + Math.cos(jAngle) * seg1Len;
            const jointY = baseY + Math.sin(jAngle) * seg1Len;

            const foldAngle = jAngle + Math.PI * 0.85 * curl * (isRightHand ? 1.0 : -1.0);
            const tipX = jointX + Math.cos(foldAngle) * seg2Len;
            const tipY = jointY + Math.sin(foldAngle) * seg2Len;

            return { baseX, baseY, jointX, jointY, tipX, tipY };
        });

        // Glow Pass
        ctx.save();
        ctx.shadowColor = neonColor;
        ctx.shadowBlur = isUltra ? 15 : 8;
        
        ctx.strokeStyle = neonColor;
        ctx.lineWidth = w * 0.043 + 6;
        ctx.lineCap = 'butt';
        ctx.beginPath();
        ctx.moveTo(wristX, wristY);
        ctx.lineTo(wristX + Math.cos(handAngle) * 3.5, wristY + Math.sin(handAngle) * 3.5);
        ctx.stroke();

        ctx.fillStyle = neonColor;
        ctx.beginPath();
        ctx.ellipse(handX, handY, palmRadius + 3, (palmRadius * 0.82) + 3, handAngle, 0, Math.PI * 2);
        ctx.fill();

        coords.forEach((coord) => {
            ctx.strokeStyle = neonColor;
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';
            
            ctx.lineWidth = w * 0.0125 + 4;
            ctx.beginPath();
            ctx.moveTo(coord.baseX, coord.baseY);
            ctx.lineTo(coord.jointX, coord.jointY);
            ctx.stroke();

            ctx.lineWidth = w * 0.009 + 4;
            ctx.beginPath();
            ctx.moveTo(coord.jointX, coord.jointY);
            ctx.lineTo(coord.tipX, coord.tipY);
            ctx.stroke();
        });
        ctx.restore();

        // Details Pass
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = w * 0.043;
        ctx.lineCap = 'butt';
        ctx.beginPath();
        ctx.moveTo(wristX, wristY);
        ctx.lineTo(wristX + Math.cos(handAngle) * 3.5, wristY + Math.sin(handAngle) * 3.5);
        ctx.stroke();

        const skinShadow = '#e0a38b';
        const skinBase = '#fcd4c0';
        
        const palmGrad = ctx.createRadialGradient(handX, handY, 1, handX, handY, palmRadius);
        palmGrad.addColorStop(0, skinBase);
        palmGrad.addColorStop(0.8, skinBase);
        palmGrad.addColorStop(1, skinShadow);
        
        ctx.fillStyle = palmGrad;
        ctx.beginPath();
        ctx.ellipse(handX, handY, palmRadius, palmRadius * 0.82, handAngle, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(200, 120, 95, 0.3)';
        ctx.lineWidth = 1;
        ctx.stroke();

        coords.forEach((coord) => {
            ctx.strokeStyle = skinBase;
            ctx.lineWidth = w * 0.0125;
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';
            ctx.beginPath();
            ctx.moveTo(coord.baseX, coord.baseY);
            ctx.lineTo(coord.jointX, coord.jointY);
            ctx.stroke();

            ctx.lineWidth = w * 0.009;
            ctx.beginPath();
            ctx.moveTo(coord.jointX, coord.jointY);
            ctx.lineTo(coord.tipX, coord.tipY);
            ctx.stroke();

            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            ctx.arc(coord.jointX, coord.jointY, w * 0.003, 0, Math.PI * 2);
            ctx.fill();
            
            ctx.strokeStyle = 'rgba(180, 100, 75, 0.35)';
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.arc(coord.jointX, coord.jointY, w * 0.006, 0, Math.PI * 2);
            ctx.stroke();
        });
    },

    animateToPreset(poseKey) {
        this.currentGestureState = poseKey;
        const overlay = document.getElementById('tts-avatar-status');
        if (overlay) {
            overlay.textContent = `PRESENTER: ${poseKey.toUpperCase().replace('_', ' ')}`;
            overlay.style.color = "var(--accent-cyan)";
        }
    },

    handleResize(canvas) {
        this.resize();
    }
};"""

    modified_content = content[:start_idx] + new_avatar_code + content[end_idx:]

    with open(filepath, 'w', encoding='utf-8') as f:
        f.write(modified_content)
    print(f"SUCCESS: {filepath} updated successfully.")
    return True

success1 = apply_patch(r"c:\Users\USER\Desktop\PDD\js\script.js")
success2 = apply_patch(r"c:\Users\USER\Desktop\PDD\script.js")
if success1 and success2:
    print("ALL PATCHES APPLIED.")
else:
    print("PATCH FAILURE OCCURRED.")
