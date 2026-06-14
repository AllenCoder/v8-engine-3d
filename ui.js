/**
 * V8 Engine 3D - UI Controller (ES Module)
 * 处理所有用户界面交互、教学模式和面板控制
 */

// Wait for DOM and engine module
document.addEventListener('DOMContentLoaded', () => {
    // Simulate loading
    const progressFill = document.getElementById('progress-fill');
    let progress = 0;
    const loadingInterval = setInterval(() => {
        progress += Math.random() * 15 + 5;
        if (progress > 100) progress = 100;
        progressFill.style.width = progress + '%';

        if (progress >= 100) {
            clearInterval(loadingInterval);
            setTimeout(() => {
                initEngine();
            }, 300);
        }
    }, 200);
});

function initEngine() {
    const canvas = document.getElementById('engine-canvas');
    window.engine3D = new window.V8Engine3D(canvas);

    // Hide loading screen
    setTimeout(() => {
        const loadingScreen = document.getElementById('loading-screen');
        loadingScreen.classList.add('fade-out');
        setTimeout(() => {
            loadingScreen.style.display = 'none';
        }, 800);
    }, 500);

    setupControls();
    setupNavigation();
    setupTeaching();
    setupPanelToggles();
    setupKeyboardShortcuts();
}

function setupControls() {
    const engine = window.engine3D;

    // RPM Slider
    const rpmSlider = document.getElementById('rpm-slider');
    const rpmDisplay = document.getElementById('rpm-display');

    rpmSlider.addEventListener('input', (e) => {
        const rpm = parseInt(e.target.value);
        engine.setRPM(rpm);
        rpmDisplay.textContent = `${rpm} RPM`;

        const ratio = rpm / 8000;
        if (ratio > 0.85) {
            rpmDisplay.style.color = '#f87171';
        } else if (ratio > 0.6) {
            rpmDisplay.style.color = '#fb923c';
        } else {
            rpmDisplay.style.color = '#22d3ee';
        }
    });

    // Play/Pause/Step
    const btnPlay = document.getElementById('btn-play');
    const btnPause = document.getElementById('btn-pause');
    const btnStep = document.getElementById('btn-step');

    btnPlay.addEventListener('click', () => {
        engine.play();
        btnPlay.classList.add('active');
        btnPause.classList.remove('active');
    });

    btnPause.addEventListener('click', () => {
        engine.pause();
        btnPause.classList.add('active');
        btnPlay.classList.remove('active');
    });

    btnStep.addEventListener('click', () => {
        engine.step();
        btnPause.classList.add('active');
        btnPlay.classList.remove('active');
    });

    // Visibility toggles
    const visibilityMap = {
        'show-block': 'block',
        'show-pistons': 'pistons',
        'show-crankshaft': 'crankshaft',
        'show-valves': 'valves',
        'show-sparkplugs': 'sparkplugs',
        'show-camshafts': 'camshafts',
    };

    Object.entries(visibilityMap).forEach(([id, part]) => {
        const checkbox = document.getElementById(id);
        checkbox.addEventListener('change', (e) => {
            engine.setVisibility(part, e.target.checked);
        });
    });

    // Particle effect toggles
    const particleEffectsMap = {
        'part-effect-combustion': 'combustion',
        'part-effect-intake': 'intake',
        'part-effect-fuel': 'fuel',
        'part-effect-exhaust': 'exhaust',
        'part-effect-oil': 'oil'
    };

    Object.entries(particleEffectsMap).forEach(([id, setting]) => {
        const checkbox = document.getElementById(id);
        if (checkbox) {
            checkbox.addEventListener('change', (e) => {
                if (engine && engine.particleSettings) {
                    engine.particleSettings[setting] = e.target.checked;
                }
            });
        }
    });

    // Particle Density Slider
    const densitySlider = document.getElementById('particle-density-slider');
    const densityDisplay = document.getElementById('particle-density-display');
    if (densitySlider && densityDisplay) {
        densitySlider.addEventListener('input', (e) => {
            const density = parseInt(e.target.value);
            densityDisplay.textContent = `${density}%`;
            if (engine && engine.particleSettings) {
                engine.particleSettings.density = density / 100;
            }
        });
    }

    // View presets
    document.querySelectorAll('.preset-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const view = btn.dataset.view;
            engine.setView(view);
        });
    });

    // Reset view
    document.getElementById('btn-reset').addEventListener('click', () => {
        engine.resetView();
    });

    // Fullscreen
    document.getElementById('btn-fullscreen').addEventListener('click', () => {
        if (document.fullscreenElement) {
            document.exitFullscreen();
        } else {
            document.documentElement.requestFullscreen();
        }
    });
}

function setupNavigation() {
    const navBtns = document.querySelectorAll('.nav-btn');

    navBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            const section = btn.dataset.section;
            const engine = window.engine3D;

            // Update active state
            if (section !== 'explode' && section !== 'xray') {
                navBtns.forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
            }

            switch (section) {
                case 'explore':
                    engine.setExploded(false);
                    engine.setXray(false);
                    hideTeaching();
                    break;
                case 'learn':
                    engine.setExploded(false);
                    engine.setXray(false);
                    startTeaching();
                    break;
                case 'explode':
                    engine.toggleExplode();
                    // Toggle active class for explode button
                    btn.classList.toggle('active', engine.isExploded);
                    hideTeaching();
                    break;
                case 'xray':
                    engine.toggleXray();
                    // Toggle active class for xray button
                    btn.classList.toggle('active', engine.isXray);
                    hideTeaching();
                    break;
            }
        });
    });
}

// ===== Teaching Mode =====
const teachingSteps = [
    {
        title: '🎯 欢迎来到 V8 发动机教学',
        text: 'V8发动机是一种具有8个气缸的内燃机，气缸以V形排列（通常呈90°夹角）。这种布局在保持紧凑尺寸的同时，提供了出色的功率密度、扭矩平顺性和标志性的排气声浪。V8发动机广泛应用于高性能汽车（如福特野马、雪佛兰科尔维特）、豪华轿车和赛车。让我们一步步了解它的结构和工作原理！',
        view: 'angle',
        rpm: 800,
        highlight: null,
    },
    {
        title: '🏗️ 缸体结构 — 发动机的骨骼',
        text: '发动机缸体（Engine Block）是V8发动机的主体框架和核心结构件。8个精密加工的气缸孔分成两排，以90°V形夹角排列在缸体上。左右两个缸列各包含4个气缸。缸体通常由铸铝合金或铸铁制成，内部设有复杂的冷却水道和润滑油道。缸体顶部安装气缸盖，下方连接曲轴箱，是所有其他部件安装的基础。',
        view: 'front',
        rpm: 0,
        highlight: 'block',
    },
    {
        title: '⚙️ 曲轴与连杆 — 动力传动核心',
        text: '曲轴（Crankshaft）是将活塞往复直线运动转换为旋转运动的关键部件。V8发动机采用独特的"十字平面"曲轴设计——4个曲柄销间隔90°排列（0°-90°-270°-180°）。每个曲柄销通过连杆（Connecting Rod）与一对活塞相连。连杆的大端连接曲柄销，小端通过活塞销连接活塞。曲轴上还装有配重块来平衡旋转质量。飞轮安装在曲轴后端，用于储存旋转能量和平滑动力输出。',
        view: 'side',
        rpm: 400,
        highlight: 'crankshaft',
    },
    {
        title: '🔵 四冲程循环 ① — 进气冲程',
        text: '第一冲程（进气冲程）：活塞从上止点（TDC）向下止点（BDC）运动。进气门由凸轮轴推开，排气门关闭。活塞下行时气缸内容积增大、压力降低，在大气压作用下，经过空气滤清器过滤和节气门计量的新鲜空气（直喷发动机）或空气-燃油混合气（多点喷射发动机）被吸入气缸。进气门开启持续时间约为180°曲轴转角。',
        view: 'side',
        rpm: 300,
        highlight: 'intake',
    },
    {
        title: '🟡 四冲程循环 ② — 压缩冲程',
        text: '第二冲程（压缩冲程）：进气门和排气门同时关闭，气缸完全密封。活塞从下止点向上止点运动，将吸入的混合气压缩到原体积的1/8到1/12（压缩比8:1至12:1）。压缩过程使混合气温度急剧升高至约400-500°C，压力达到15-20个大气压。高温高压状态有利于燃烧的快速和完全。在压缩冲程末端（活塞接近上止点时），火花塞准备点火。',
        view: 'side',
        rpm: 300,
        highlight: 'compression',
    },
    {
        title: '🔴 四冲程循环 ③ — 做功冲程（动力冲程）',
        text: '第三冲程（做功冲程）：这是唯一产生动力的冲程！在压缩冲程末端，火花塞产生约40,000V的高压电弧，点燃被压缩的混合气。燃烧释放大量热能，气体温度瞬间升至2000-2500°C，压力达到40-60个大气压。高压气体猛烈膨胀，推动活塞从上止点快速下行至下止点。活塞通过连杆将力传递给曲轴，产生旋转扭矩，驱动车辆行驶。',
        view: 'side',
        rpm: 300,
        highlight: 'power',
    },
    {
        title: '⚪ 四冲程循环 ④ — 排气冲程',
        text: '第四冲程（排气冲程）：排气门打开，活塞从下止点向上运动。燃烧后的废气（主要成分为CO₂、H₂O、N₂）在活塞上行的推压和自身残余压力下，经排气门排出气缸，进入排气歧管。废气温度约800-900°C。当活塞再次到达上止点时，排气门关闭，进气门开始打开，一个完整的四冲程循环结束。一个完整循环需要曲轴旋转两整圈（720°）。',
        view: 'side',
        rpm: 300,
        highlight: 'exhaust',
    },
    {
        title: '🔥 V8 点火顺序与做功均匀性',
        text: 'V8发动机的8个气缸按照特定顺序依次做功，常见的点火顺序为1-8-4-3-6-5-7-2。由于采用十字平面曲轴（曲柄销间隔90°），每隔90°曲轴转角就有一个气缸点火做功，确保在720°的完整循环中均匀分布8次做功。这种设计使V8发动机运转极为平顺，振动极小。十字平面曲轴还赋予了V8引擎标志性的"咕噜咕噜"排气声浪，区别于平面曲轴的高亢声调。',
        view: 'angle',
        rpm: 1200,
        highlight: null,
    },
    {
        title: '🔧 凸轮轴与气门正时',
        text: '凸轮轴（Camshaft）是控制气门开闭时机的关键部件。V8发动机每个缸列各有一根凸轮轴（OHC布局），通过正时链条与曲轴相连。凸轮轴以曲轴一半的转速旋转——因为在四冲程循环中，每个气门只需在两圈中开闭一次。凸轮轴上的偏心凸轮凸起推动气门打开，气门弹簧提供回位力使气门关闭。每个气缸有一个进气门和一个排气门（高性能发动机可达4气门/缸）。',
        view: 'top',
        rpm: 600,
        highlight: 'camshafts',
    },
    {
        title: '🌬️ 进气与排气系统',
        text: '进气歧管（Intake Manifold）将经过过滤和计量的空气均匀分配到各缸。上方的稳压腔（Plenum）缓冲进气脉动，各分支管（Runner）经过精心设计以优化进气效率。排气歧管（Exhaust Manifold/Header）收集各缸排出的高温废气，导入排气管和三元催化转换器。现代V8发动机的排气歧管通常采用等长设计，以减少排气干涉，最大化发动机功率。',
        view: 'angle',
        rpm: 800,
        highlight: null,
    },
    {
        title: '🎉 恭喜！探索完成',
        text: '您已经系统地了解了V8发动机的基本结构和工作原理！现在您可以：\n• 🖱️ 鼠标拖拽旋转/缩放/平移模型自由探索\n• 👆 点击各部件查看详细说明\n• 🎚️ 调整转速滑块观察不同RPM下的运行状态\n• 💥 使用"爆炸视图"查看部件拆解\n• 🔬 使用"透视模式"透过缸体看内部结构\n• ⌨️ 快捷键：空格=暂停/播放，E=爆炸视图，X=透视，R=重置\n\n享受探索的乐趣吧！',
        view: 'angle',
        rpm: 800,
        highlight: null,
    },
];

let currentTeachingStep = 0;

function setupTeaching() {
    const dots = document.getElementById('teaching-dots');

    // Create dots
    teachingSteps.forEach((_, idx) => {
        const dot = document.createElement('div');
        dot.className = 'teaching-dot' + (idx === 0 ? ' active' : '');
        dot.dataset.index = idx;
        dot.addEventListener('click', () => {
            currentTeachingStep = idx;
            showTeachingStep(idx);
        });
        dots.appendChild(dot);
    });

    // Navigation
    document.getElementById('teach-next').addEventListener('click', () => {
        if (currentTeachingStep < teachingSteps.length - 1) {
            currentTeachingStep++;
            showTeachingStep(currentTeachingStep);
        } else {
            hideTeaching();
        }
    });

    document.getElementById('teach-prev').addEventListener('click', () => {
        if (currentTeachingStep > 0) {
            currentTeachingStep--;
            showTeachingStep(currentTeachingStep);
        }
    });

    document.getElementById('teaching-close').addEventListener('click', () => {
        hideTeaching();
    });
}

function startTeaching() {
    currentTeachingStep = 0;
    document.getElementById('teaching-overlay').classList.remove('hidden');
    showTeachingStep(0);
}

function hideTeaching() {
    document.getElementById('teaching-overlay').classList.add('hidden');
    document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
    document.getElementById('nav-explore').classList.add('active');
}

function showTeachingStep(index) {
    const step = teachingSteps[index];
    const engine = window.engine3D;

    document.getElementById('teaching-badge').textContent = `步骤 ${index + 1}/${teachingSteps.length}`;
    document.getElementById('teaching-title').textContent = step.title;
    document.getElementById('teaching-text').textContent = step.text;

    // Update dots
    document.querySelectorAll('.teaching-dot').forEach((dot, idx) => {
        dot.classList.toggle('active', idx === index);
    });

    // Update prev/next buttons
    document.getElementById('teach-prev').style.visibility = index === 0 ? 'hidden' : 'visible';
    document.getElementById('teach-next').textContent = index === teachingSteps.length - 1 ? '完成 ✓' : '下一步 →';

    // Apply view
    if (step.view && engine) {
        engine.setView(step.view);
    }

    // Apply RPM
    if (step.rpm !== undefined && engine) {
        engine.setRPM(step.rpm);
        if (step.rpm === 0) {
            engine.pause();
        } else {
            engine.play();
        }
        document.getElementById('rpm-slider').value = step.rpm;
        document.getElementById('rpm-display').textContent = `${step.rpm} RPM`;
    }

    // Highlight stroke cards
    document.querySelectorAll('.stroke-card').forEach(card => {
        card.classList.remove('highlight-pulse');
    });

    if (step.highlight) {
        const strokeMap = {
            intake: 'stroke-intake',
            compression: 'stroke-compression',
            power: 'stroke-power',
            exhaust: 'stroke-exhaust',
        };
        const cardId = strokeMap[step.highlight];
        if (cardId) {
            document.getElementById(cardId)?.classList.add('highlight-pulse');
        }
    }

    // Animate the teaching step card
    const stepEl = document.getElementById('teaching-step');
    stepEl.style.animation = 'none';
    stepEl.offsetHeight; // trigger reflow
    stepEl.style.animation = null;
}

function setupPanelToggles() {
    document.getElementById('toggle-controls').addEventListener('click', () => {
        document.getElementById('control-panel').classList.toggle('collapsed');
    });

    document.getElementById('toggle-info').addEventListener('click', () => {
        document.getElementById('info-panel').classList.toggle('collapsed');
    });
}

function setupKeyboardShortcuts() {
    document.addEventListener('keydown', (e) => {
        const engine = window.engine3D;
        if (!engine) return;

        switch (e.key) {
            case ' ':
                e.preventDefault();
                if (engine.isPlaying) {
                    engine.pause();
                    document.getElementById('btn-pause').classList.add('active');
                    document.getElementById('btn-play').classList.remove('active');
                } else {
                    engine.play();
                    document.getElementById('btn-play').classList.add('active');
                    document.getElementById('btn-pause').classList.remove('active');
                }
                break;
            case 'e':
            case 'E':
                engine.toggleExplode();
                break;
            case 'x':
            case 'X':
                engine.toggleXray();
                break;
            case 'r':
            case 'R':
                engine.resetView();
                break;
            case '1':
                engine.setView('front');
                break;
            case '2':
                engine.setView('side');
                break;
            case '3':
                engine.setView('top');
                break;
            case '4':
                engine.setView('angle');
                break;
            case 'ArrowUp':
                e.preventDefault();
                engine.setRPM(engine.rpm + 200);
                document.getElementById('rpm-slider').value = engine.rpm;
                document.getElementById('rpm-display').textContent = `${Math.round(engine.rpm)} RPM`;
                break;
            case 'ArrowDown':
                e.preventDefault();
                engine.setRPM(engine.rpm - 200);
                document.getElementById('rpm-slider').value = engine.rpm;
                document.getElementById('rpm-display').textContent = `${Math.round(engine.rpm)} RPM`;
                break;
            case 'n':
            case 'N':
                if (!document.getElementById('teaching-overlay').classList.contains('hidden')) {
                    if (currentTeachingStep < teachingSteps.length - 1) {
                        currentTeachingStep++;
                        showTeachingStep(currentTeachingStep);
                    }
                }
                break;
            case 'p':
            case 'P':
                if (!document.getElementById('teaching-overlay').classList.contains('hidden')) {
                    if (currentTeachingStep > 0) {
                        currentTeachingStep--;
                        showTeachingStep(currentTeachingStep);
                    }
                }
                break;
        }
    });
}

// Listen for part selection events
window.addEventListener('partSelected', (e) => {
    // Additional interaction if needed
});
