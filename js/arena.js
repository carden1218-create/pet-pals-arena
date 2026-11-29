import * as THREE from 'three';
import { getCrayonTexture, makeToonMaterial, addOutline } from './models.js';

export function createArena(scene, renderer) {
    const group = new THREE.Group();
    scene.add(group);

    // Lighting
    const hemi = new THREE.HemisphereLight(0xfff6de, 0x96cf4e, 0.8);
    group.add(hemi);
    const sun = new THREE.DirectionalLight(0xffffff, 1.2);
    sun.position.set(10, 20, 10);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.left = sun.shadow.camera.bottom = -20;
    sun.shadow.camera.right = sun.shadow.camera.top = 20;
    group.add(sun);

    const crayon = getCrayonTexture();

    // Grass Field (Radius 14)
    const grassGeo = new THREE.CircleGeometry(14, 64);
    const grassMat = makeToonMaterial('#96cf4e');
    grassMat.map = crayon;
    const grass = new THREE.Mesh(grassGeo, grassMat);
    grass.rotation.x = -Math.PI / 2;
    grass.receiveShadow = true;
    group.add(grass);

    // Sandy Path Ring (Radius 14 to 15)
    const pathGeo = new THREE.RingGeometry(13.8, 15.2, 64);
    const pathMat = makeToonMaterial('#edd49f');
    const path = new THREE.Mesh(pathGeo, pathMat);
    path.rotation.x = -Math.PI / 2;
    path.position.y = 0.01;
    group.add(path);

    // Floating Island Base (The earthy cliff skirt)
    const islandGeo = new THREE.CylinderGeometry(15, 10, 8, 32, 1, true);
    const islandMat = makeToonMaterial('#8c7464');
    const island = new THREE.Mesh(islandGeo, islandMat);
    island.position.y = -4;
    group.add(island);

    const islandBottomGeo = new THREE.SphereGeometry(11, 32, 16, 0, Math.PI * 2, Math.PI/2, Math.PI/2);
    const islandBottom = new THREE.Mesh(islandBottomGeo, islandMat);
    islandBottom.position.y = -8;
    islandBottom.scale.y = 0.5;
    group.add(islandBottom);

    // Boundary elements (Rocks and hedges at R=15.5)
    const rockGeo = new THREE.IcosahedronGeometry(1, 1);
    const rockMat = makeToonMaterial('#a0a0a0');
    const hedgeGeo = new THREE.CapsuleGeometry(0.8, 1.2, 4, 8);
    const hedgeMat = makeToonMaterial('#6ea131');

    for (let i = 0; i < 24; i++) {
        const angle = (i / 24) * Math.PI * 2;
        const x = Math.cos(angle) * 16.5;
        const z = Math.sin(angle) * 16.5;
        if (i % 3 === 0) {
            const rock = new THREE.Mesh(rockGeo, rockMat);
            rock.position.set(x, 0.2, z);
            rock.scale.set(1 + Math.random(), 0.5 + Math.random(), 1 + Math.random());
            rock.rotation.set(Math.random(), Math.random(), Math.random());
            addOutline(rock); group.add(rock);
        } else {
            const hedge = new THREE.Mesh(hedgeGeo, hedgeMat);
            hedge.position.set(x, 0.4, z);
            hedge.rotation.y = angle;
            addOutline(hedge); group.add(hedge);
        }
    }

    // Toon Trees (Gen-1 Style)
    const treeTrunkGeo = new THREE.CylinderGeometry(0.3, 0.5, 2);
    const treeLeafGeo = new THREE.SphereGeometry(1.5, 8, 8);
    const appleGeo = new THREE.SphereGeometry(0.2, 6, 6);
    const appleMat = makeToonMaterial('#ff4b1f');

    const spawnTree = (px, pz) => {
        const t = new THREE.Group();
        const trunk = new THREE.Mesh(treeTrunkGeo, islandMat); trunk.position.y = 1; addOutline(trunk); t.add(trunk);
        const leaves = new THREE.Mesh(treeLeafGeo, hedgeMat); leaves.position.y = 2.5; leaves.scale.y = 1.2; addOutline(leaves); t.add(leaves);
        for(let i=0; i<3; i++) {
            const a = new THREE.Mesh(appleGeo, appleMat);
            a.position.set(Math.sin(i*2)*1.2, 2.2 + Math.random(), Math.cos(i*2)*1.2); t.add(a);
        }
        t.position.set(px, 0, pz); group.add(t);
    };
    spawnTree(-16, -10); spawnTree(16, 10); spawnTree(0, -18);

    // Instanced Grass Tufts
    const tuftGeo = new THREE.ConeGeometry(0.06, 0.28, 4);
    const tuftMat = makeToonMaterial('#ffffff');
    const grassCount = 220 * 3;
    const instGrass = new THREE.InstancedMesh(tuftGeo, tuftMat, grassCount);
    const dummy = new THREE.Object3D();
    const gCols = ['#7cc443', '#96cf4e', '#5fae3a'].map(c => new THREE.Color(c));
    let idx = 0;
    for (let i = 0; i < 220; i++) {
        let r, a, x, z, ok = false;
        while(!ok) {
            r = 2 + Math.random() * 11.5; a = Math.random() * Math.PI * 2;
            x = Math.cos(a)*r; z = Math.sin(a)*r;
            if (new THREE.Vector2(x, z).distanceTo(new THREE.Vector2(0, 8)) > 2.5 && 
                new THREE.Vector2(x, z).distanceTo(new THREE.Vector2(0, -8)) > 2.5) ok = true;
        }
        const col = gCols[Math.floor(Math.random()*3)];
        for(let j=0; j<3; j++) {
            dummy.position.set(x + (Math.random()-0.5)*0.2, 0.14, z + (Math.random()-0.5)*0.2);
            dummy.rotation.set((Math.random()-0.5)*0.3, Math.random()*Math.PI, (Math.random()-0.5)*0.3);
            dummy.scale.setScalar(0.6 + Math.random()*0.8); dummy.updateMatrix();
            instGrass.setMatrixAt(idx, dummy.matrix); instGrass.setColorAt(idx, col);
            idx++;
        }
    }
    group.add(instGrass);

    const flowerCol = ['#ffffff', '#ff7aa8', '#ffd54a'].map(c => new THREE.Color(c));
    const instFlower = new THREE.InstancedMesh(new THREE.SphereGeometry(0.06, 6, 6), new THREE.MeshBasicMaterial(), 10);
    for(let i=0; i<10; i++){
        const r = 3 + Math.random()*10, a = Math.random()*Math.PI*2;
        dummy.position.set(Math.cos(a)*r, 0.05, Math.sin(a)*r); dummy.updateMatrix();
        instFlower.setMatrixAt(i, dummy.matrix); instFlower.setColorAt(i, flowerCol[i%3]);
    }
    group.add(instFlower);

    // Sky Dome
    const skyGeo = new THREE.SphereGeometry(100, 32, 15);
    const skyMat = new THREE.ShaderMaterial({
        uniforms: {
            topColor: { value: new THREE.Color(0xbfe6ff) },
            bottomColor: { value: new THREE.Color(0xfdf6de) }
        },
        vertexShader: `
            varying vec3 vWorldPosition;
            void main() {
                vec4 worldPosition = modelMatrix * vec4(position, 1.0);
                vWorldPosition = worldPosition.xyz;
                gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            }`,
        fragmentShader: `
            uniform vec3 topColor;
            uniform vec3 bottomColor;
            varying vec3 vWorldPosition;
            void main() {
                float h = normalize(vWorldPosition).y;
                gl_FragColor = vec4(mix(bottomColor, topColor, max(h, 0.0)), 1.0);
            }`,
        side: THREE.BackSide
    });
    const sky = new THREE.Mesh(skyGeo, skyMat);
    group.add(sky);

    return {
        update(dt, time) {
            // Gentle swaying
            instGrass.rotation.x = Math.sin(time * 2) * 0.05;
            instGrass.instanceMatrix.needsUpdate = true;
        },
        groundHeightAt(x, z) {
            return 0; // Flat arena floor
        },
        dispose() {
            group.traverse(m => { if(m.geometry) m.geometry.dispose(); if(m.material) m.material.dispose(); });
        }
    };
}
