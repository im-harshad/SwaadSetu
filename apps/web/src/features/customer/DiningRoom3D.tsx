"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import type { DietaryTag } from "@swaadsetu/shared";
import {
  Bot,
  Compass,
  Flame,
  MapPin,
  MoveDown,
  MoveLeft,
  MoveRight,
  MoveUp,
  Plus,
  Sparkles,
  Utensils,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatMoney } from "@/lib/utils";
import type { PublicMenuCategory, PublicMenuItem } from "./types";

interface DiningRoom3DProps {
  restaurantName: string;
  currency: string;
  categories: PublicMenuCategory[];
  dietaryFilter: DietaryTag | "ALL";
  searchQuery: string;
  focusedCategoryId: string | null;
  onSelectItem: (item: PublicMenuItem) => void;
  onOpenWaiter: () => void;
}

interface ProjectedLabel {
  id: string;
  kind: "dish" | "station" | "waiter";
  title: string;
  subtitle?: string;
  x: number;
  y: number;
  isVeg?: boolean;
  isSoldOut?: boolean;
  highlighted?: boolean;
  item?: PublicMenuItem;
  categoryId?: string;
}

interface StationPlacement {
  category: PublicMenuCategory;
  position: THREE.Vector3;
  lookFrom: THREE.Vector3;
  faceAngle: number;
  tableWidth: number;
  items: Array<{ item: PublicMenuItem; worldPos: THREE.Vector3 }>;
}

function getDishAccentHex(item: PublicMenuItem): number {
  const n = item.name.toLowerCase();
  if (n.includes("palak") || n.includes("verde") || n.includes("salad")) return 0x16a34a;
  if (n.includes("mango") || n.includes("lemon") || n.includes("corn")) return 0xf59e0b;
  if (n.includes("blueberry") || n.includes("black mamba")) return 0x4338ca;
  if (n.includes("kokum") || n.includes("tomato") || n.includes("arrabiata")) return 0xdc2626;
  if (n.includes("brownie") || n.includes("lava") || n.includes("chocolate")) return 0x5c2d16;
  if (n.includes("alfredo") || n.includes("malai") || n.includes("cheese")) return 0xfef3c7;
  if (n.includes("biryani") || n.includes("saffron")) return 0xd97706;
  return item.isVeg ? 0xb45309 : 0x991b1b;
}

function createDishMesh(item: PublicMenuItem): THREE.Group {
  const group = new THREE.Group();
  const accentHex = getDishAccentHex(item);
  const catLower = item.categoryName.toLowerCase();
  const nameLower = item.name.toLowerCase();

  const ringColor = item.isSoldOut ? 0x78716c : item.isVeg ? 0x16a34a : 0xdc2626;
  const ringMat = new THREE.MeshStandardMaterial({
    color: ringColor,
    emissive: ringColor,
    emissiveIntensity: 0.55,
    roughness: 0.3,
  });
  const baseRing = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.02, 10, 28), ringMat);
  baseRing.rotation.x = Math.PI / 2;
  baseRing.position.y = 0.015;
  group.add(baseRing);

  const plateMat = new THREE.MeshStandardMaterial({
    color: 0xfaf5ef,
    roughness: 0.22,
    metalness: 0.08,
  });

  if (catLower.includes("pizza")) {
    // Wooden pizza peel + crust + melted cheese + toppings
    const peel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.25, 0.25, 0.025, 24),
      new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.65 }),
    );
    peel.position.y = 0.02;
    group.add(peel);

    const crust = new THREE.Mesh(
      new THREE.CylinderGeometry(0.22, 0.22, 0.03, 24),
      new THREE.MeshStandardMaterial({ color: 0xe6be8a, roughness: 0.8 }),
    );
    crust.position.y = 0.045;
    group.add(crust);

    const cheese = new THREE.Mesh(
      new THREE.CylinderGeometry(0.19, 0.19, 0.012, 24),
      new THREE.MeshStandardMaterial({ color: 0xfde047, roughness: 0.4 }),
    );
    cheese.position.y = 0.064;
    group.add(cheese);

    const toppingMat = new THREE.MeshStandardMaterial({ color: accentHex, roughness: 0.5 });
    for (const [tx, tz] of [
      [-0.08, 0.05],
      [0.08, 0.06],
      [0.01, -0.09],
      [-0.06, -0.06],
    ] as const) {
      const top = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.014, 12), toppingMat);
      top.position.set(tx, 0.074, tz);
      group.add(top);
    }
  } else if (catLower.includes("burger")) {
    // Sesame bun + patty + lettuce + cheese
    const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.2, 0.025, 24), plateMat);
    plate.position.y = 0.02;
    group.add(plate);

    const bunColor = nameLower.includes("black mamba") ? 0x1c1917 : 0xd99b52;
    const bunMat = new THREE.MeshStandardMaterial({ color: bunColor, roughness: 0.65 });
    const botBun = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.14, 0.05, 20), bunMat);
    botBun.position.y = 0.06;
    group.add(botBun);

    const patty = new THREE.Mesh(
      new THREE.CylinderGeometry(0.155, 0.155, 0.045, 20),
      new THREE.MeshStandardMaterial({ color: item.isVeg ? 0x9a3412 : 0x5c2d16, roughness: 0.8 }),
    );
    patty.position.y = 0.11;
    group.add(patty);

    const lettuce = new THREE.Mesh(
      new THREE.CylinderGeometry(0.165, 0.165, 0.018, 18),
      new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.7 }),
    );
    lettuce.position.y = 0.14;
    group.add(lettuce);

    const topBun = new THREE.Mesh(
      new THREE.SphereGeometry(0.15, 20, 14, 0, Math.PI * 2, 0, Math.PI / 2),
      bunMat,
    );
    topBun.position.y = 0.15;
    group.add(topBun);
  } else if (catLower.includes("sizzler")) {
    // Wooden sizzler base + cast iron skillet + vibrant sizzle mound
    const wood = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.03, 0.28),
      new THREE.MeshStandardMaterial({ color: 0x5c2d16, roughness: 0.7 }),
    );
    wood.position.y = 0.025;
    group.add(wood);

    const iron = new THREE.Mesh(
      new THREE.BoxGeometry(0.36, 0.025, 0.23),
      new THREE.MeshStandardMaterial({ color: 0x1c1917, metalness: 0.75, roughness: 0.35 }),
    );
    iron.position.y = 0.05;
    group.add(iron);

    const patty = new THREE.Mesh(
      new THREE.SphereGeometry(0.09, 14, 12),
      new THREE.MeshStandardMaterial({ color: accentHex, roughness: 0.55 }),
    );
    patty.scale.set(1.2, 0.65, 0.9);
    patty.position.set(-0.04, 0.09, 0);
    group.add(patty);

    const rice = new THREE.Mesh(
      new THREE.ConeGeometry(0.075, 0.09, 14),
      new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.7 }),
    );
    rice.position.set(0.09, 0.1, 0.02);
    group.add(rice);
  } else if (catLower.includes("sandwich") || catLower.includes("wrap")) {
    const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.2, 0.025, 24), plateMat);
    plate.position.y = 0.02;
    group.add(plate);

    const bread = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.075, 0.16),
      new THREE.MeshStandardMaterial({ color: 0xe6be8a, roughness: 0.75 }),
    );
    bread.position.y = 0.07;
    bread.rotation.y = 0.4;
    group.add(bread);

    const filling = new THREE.Mesh(
      new THREE.BoxGeometry(0.245, 0.025, 0.165),
      new THREE.MeshStandardMaterial({ color: accentHex, roughness: 0.6 }),
    );
    filling.position.y = 0.07;
    filling.rotation.y = 0.4;
    group.add(filling);
  } else if (catLower.includes("dessert") || catLower.includes("ice cream")) {
    if (nameLower.includes("scoop")) {
      const cup = new THREE.Mesh(
        new THREE.CylinderGeometry(0.13, 0.09, 0.12, 20),
        new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.4 }),
      );
      cup.position.y = 0.07;
      group.add(cup);

      const scoop1 = new THREE.Mesh(
        new THREE.SphereGeometry(0.09, 16, 16),
        new THREE.MeshStandardMaterial({ color: 0xf472b6, roughness: 0.45 }),
      );
      scoop1.position.set(-0.03, 0.16, 0);
      group.add(scoop1);

      if (nameLower.includes("double")) {
        const scoop2 = new THREE.Mesh(
          new THREE.SphereGeometry(0.085, 16, 16),
          new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.45 }),
        );
        scoop2.position.set(0.05, 0.19, 0.02);
        group.add(scoop2);
      }
    } else {
      const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.18, 0.03, 24), plateMat);
      plate.position.y = 0.025;
      group.add(plate);

      const cake = new THREE.Mesh(
        new THREE.CylinderGeometry(0.12, 0.13, 0.11, 20),
        new THREE.MeshStandardMaterial({ color: accentHex, roughness: 0.5 }),
      );
      cake.position.y = 0.09;
      group.add(cake);

      const cream = new THREE.Mesh(
        new THREE.SphereGeometry(0.055, 14, 14),
        new THREE.MeshStandardMaterial({ color: 0xfffbeb, roughness: 0.35 }),
      );
      cream.position.y = 0.165;
      group.add(cream);
    }
  } else if (catLower.includes("bread")) {
    const copperMat = new THREE.MeshStandardMaterial({
      color: 0xb45309,
      metalness: 0.65,
      roughness: 0.3,
    });
    const platter = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.18, 0.035, 24), copperMat);
    platter.position.y = 0.025;
    group.add(platter);

    const naanMat = new THREE.MeshStandardMaterial({ color: 0xe6be8a, roughness: 0.85 });
    for (let i = 0; i < 3; i++) {
      const naan = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.02, 16), naanMat);
      naan.scale.set(1.1, 1, 0.78);
      naan.position.set(0, 0.055 + i * 0.024, 0);
      naan.rotation.y = i * 0.5;
      group.add(naan);
    }
  } else {
    // Soup / Salad / Curry / Pasta / Starter bowl
    const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.19, 0.025, 24), plateMat);
    plate.position.y = 0.02;
    group.add(plate);

    const isCopper =
      catLower.includes("main course") ||
      catLower.includes("biryani") ||
      catLower.includes("starter") ||
      catLower.includes("share");
    const bowlMat = isCopper
      ? new THREE.MeshStandardMaterial({ color: 0xb45309, metalness: 0.65, roughness: 0.3 })
      : plateMat;

    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.12, 0.12, 22), bowlMat);
    bowl.position.y = 0.09;
    group.add(bowl);

    const contents = new THREE.Mesh(
      new THREE.CylinderGeometry(0.155, 0.155, 0.028, 22),
      new THREE.MeshStandardMaterial({ color: accentHex, roughness: 0.55 }),
    );
    contents.position.y = 0.145;
    group.add(contents);

    const garnish = new THREE.Mesh(
      new THREE.SphereGeometry(0.032, 10, 10),
      new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.4 }),
    );
    garnish.position.y = 0.165;
    group.add(garnish);
  }

  return group;
}

function createVirtualWaiterModel(): THREE.Group {
  const group = new THREE.Group();

  const podium = new THREE.Mesh(
    new THREE.BoxGeometry(1.1, 1.08, 0.6),
    new THREE.MeshStandardMaterial({ color: 0x5c2d16, roughness: 0.6 }),
  );
  podium.position.set(0, 0.54, 0.48);
  group.add(podium);

  const podiumTop = new THREE.Mesh(
    new THREE.BoxGeometry(1.18, 0.06, 0.68),
    new THREE.MeshStandardMaterial({ color: 0xd97706, metalness: 0.65, roughness: 0.25 }),
  );
  podiumTop.position.set(0, 1.1, 0.48);
  group.add(podiumTop);

  const body = new THREE.Group();
  body.position.set(0, 0, -0.15);

  const torso = new THREE.Mesh(
    new THREE.CylinderGeometry(0.24, 0.28, 0.85, 20),
    new THREE.MeshStandardMaterial({ color: 0x9a3412, roughness: 0.5 }),
  );
  torso.position.y = 1.02;
  body.add(torso);

  const sash = new THREE.Mesh(
    new THREE.CylinderGeometry(0.25, 0.26, 0.14, 20),
    new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.35, roughness: 0.35 }),
  );
  sash.position.y = 0.92;
  body.add(sash);

  const legs = new THREE.Mesh(
    new THREE.CylinderGeometry(0.22, 0.2, 0.65, 16),
    new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.8 }),
  );
  legs.position.y = 0.325;
  body.add(legs);

  const head = new THREE.Mesh(
    new THREE.SphereGeometry(0.19, 20, 20),
    new THREE.MeshStandardMaterial({ color: 0xe7b98f, roughness: 0.6 }),
  );
  head.position.y = 1.62;
  body.add(head);

  const turban = new THREE.Mesh(
    new THREE.TorusGeometry(0.15, 0.065, 12, 24),
    new THREE.MeshStandardMaterial({ color: 0xc2410c, roughness: 0.45 }),
  );
  turban.rotation.x = Math.PI / 2;
  turban.position.y = 1.74;
  body.add(turban);

  const halo = new THREE.Mesh(
    new THREE.TorusGeometry(0.46, 0.024, 10, 32),
    new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.85,
    }),
  );
  halo.rotation.x = Math.PI / 2;
  halo.position.y = 0.03;
  body.add(halo);

  body.name = "waiter-avatar";
  group.add(body);
  return group;
}

export function DiningRoom3D({
  restaurantName,
  currency,
  categories,
  dietaryFilter,
  searchQuery,
  focusedCategoryId,
  onSelectItem,
  onOpenWaiter,
}: DiningRoom3DProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [webglError, setWebglError] = useState(false);
  const [labels, setLabels] = useState<ProjectedLabel[]>([]);
  const [hoveredItemId, setHoveredItemId] = useState<string | null>(null);
  const [activeStationId, setActiveStationId] = useState<string | null>(categories[0]?.id ?? null);
  const [camHud, setCamHud] = useState({ x: 0, z: 9, yaw: 0 });

  const keysPressed = useRef<Record<string, boolean>>({});
  const targetCameraPos = useRef<THREE.Vector3 | null>(null);
  const targetYaw = useRef<number | null>(null);
  const targetPitch = useRef<number | null>(null);

  const hoveredItemIdRef = useRef<string | null>(hoveredItemId);
  const activeStationIdRef = useRef<string | null>(activeStationId);
  const onSelectItemRef = useRef(onSelectItem);
  const onOpenWaiterRef = useRef(onOpenWaiter);

  useEffect(() => {
    hoveredItemIdRef.current = hoveredItemId;
  }, [hoveredItemId]);

  useEffect(() => {
    activeStationIdRef.current = activeStationId;
  }, [activeStationId]);

  useEffect(() => {
    onSelectItemRef.current = onSelectItem;
    onOpenWaiterRef.current = onOpenWaiter;
  }, [onSelectItem, onOpenWaiter]);

  const itemById = useMemo(() => {
    const map = new Map<string, PublicMenuItem>();
    for (const c of categories) {
      for (const it of c.items) map.set(it.id, it);
    }
    return map;
  }, [categories]);

  const matchingItemIds = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const set = new Set<string>();
    for (const c of categories) {
      for (const item of c.items) {
        let ok = true;
        if (dietaryFilter !== "ALL") {
          if (dietaryFilter === "VEG") {
            ok =
              item.isVeg ||
              item.dietaryTag === "VEG" ||
              item.dietaryTag === "JAIN" ||
              item.dietaryTag === "VEGAN";
          } else {
            ok = item.dietaryTag === dietaryFilter;
          }
        }
        if (ok && q) {
          ok =
            item.name.toLowerCase().includes(q) ||
            (item.description ?? "").toLowerCase().includes(q);
        }
        if (ok) set.add(item.id);
      }
    }
    return set;
  }, [categories, dietaryFilter, searchQuery]);

  const matchingItemIdsRef = useRef<Set<string>>(matchingItemIds);
  useEffect(() => {
    matchingItemIdsRef.current = matchingItemIds;
  }, [matchingItemIds]);

  // Quick-jump matching items when searching in 3D mode
  const searchMatches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    const results: PublicMenuItem[] = [];
    for (const c of categories) {
      for (const item of c.items) {
        if (matchingItemIds.has(item.id)) results.push(item);
        if (results.length >= 8) return results;
      }
    }
    return results;
  }, [categories, searchQuery, matchingItemIds]);

  // Spacious Double-Arc Grand Pavilion layout supporting 5 to 25+ stations cleanly
  const stations: StationPlacement[] = useMemo(() => {
    const count = Math.max(1, categories.length);
    const useTwoRings = count > 8;
    const innerCount = useTwoRings ? Math.ceil(count / 2) : count;

    return categories.map((cat, idx) => {
      const isOuter = useTwoRings && idx >= innerCount;
      const ringIndex = isOuter ? idx - innerCount : idx;
      const ringTotal = isOuter ? count - innerCount : innerCount;
      const radius = isOuter ? 14.8 : count <= 4 ? 6.6 : 8.6;

      const angleSpan = Math.PI * 1.15;
      const startAngle = -Math.PI / 2 - angleSpan / 2;
      const angle =
        ringTotal === 1
          ? -Math.PI / 2
          : startAngle + (ringIndex / (ringTotal - 1)) * angleSpan + (isOuter ? 0.08 : 0);

      const sx = Math.cos(angle) * radius;
      const sz = Math.sin(angle) * radius + 1.5;
      const stationPos = new THREE.Vector3(sx, 0, sz);

      const inwardDir = new THREE.Vector3(-sx, 0, 3.5 - sz).normalize();
      const faceAngle = Math.atan2(inwardDir.x, inwardDir.z);
      const lookFrom = stationPos.clone().addScaledVector(inwardDir, 2.95);
      lookFrom.y = 1.82;

      // Display up to 8 representative 3D dish models cleanly per counter while Tasting Dock lists ALL items
      const displayItems = cat.items.slice(0, 8);
      const cols = Math.min(4, Math.max(1, displayItems.length));
      const tableWidth = Math.max(2.6, cols * 0.85 + 0.6);

      const items = displayItems.map((item, itemIdx) => {
        const col = itemIdx % cols;
        const row = Math.floor(itemIdx / cols);
        const lx = (col - (cols - 1) / 2) * 0.72;
        const lz = (row - 0.5) * 0.65;
        const localOffset = new THREE.Vector3(lx, 0.92, lz);
        localOffset.applyAxisAngle(new THREE.Vector3(0, 1, 0), faceAngle);
        return {
          item,
          worldPos: stationPos.clone().add(localOffset),
        };
      });

      return { category: cat, position: stationPos, lookFrom, faceAngle, tableWidth, items };
    });
  }, [categories]);

  const activeStation = stations.find((s) => s.category.id === activeStationId) ?? stations[0];
  const activeStationFilteredItems = useMemo(() => {
    if (!activeStation) return [];
    return activeStation.category.items.filter((it) => matchingItemIds.has(it.id));
  }, [activeStation, matchingItemIds]);

  const walkToPosition = (pos: THREE.Vector3, lookAtTarget: THREE.Vector3) => {
    targetCameraPos.current = pos.clone();
    const dir = lookAtTarget.clone().sub(pos);
    const horizDist = Math.hypot(dir.x, dir.z);
    targetYaw.current = Math.atan2(-dir.x, -dir.z);
    targetPitch.current = Math.atan2(dir.y, horizDist);
  };

  const visitStation = (station: StationPlacement) => {
    setActiveStationId(station.category.id);
    const target = station.position.clone();
    target.y = 1.02;
    walkToPosition(station.lookFrom, target);
  };

  useEffect(() => {
    if (!focusedCategoryId) return;
    const found = stations.find((s) => s.category.id === focusedCategoryId);
    if (found) {
      setActiveStationId(found.category.id);
      const target = found.position.clone();
      target.y = 1.02;
      walkToPosition(found.lookFrom, target);
    }
  }, [focusedCategoryId, stations]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    } catch {
      setWebglError(true);
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.innerHTML = "";
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x21110a);
    scene.fog = new THREE.Fog(0x21110a, 18, 48);

    const camera = new THREE.PerspectiveCamera(
      58,
      container.clientWidth / Math.max(1, container.clientHeight),
      0.1,
      80,
    );
    camera.position.set(0, 1.82, 9.2);
    let yaw = 0;
    let pitch = -0.07;

    // Warm Hospitality Lighting
    scene.add(new THREE.HemisphereLight(0xfff1dc, 0x3f1508, 1.25));

    const sun = new THREE.DirectionalLight(0xffe4c4, 1.35);
    sun.position.set(8, 15, 9);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    scene.add(sun);

    const hostLight = new THREE.PointLight(0xfdba74, 2.6, 15);
    hostLight.position.set(0, 3.6, 4.2);
    scene.add(hostLight);

    // Grand Pavilion Floor
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(46, 46),
      new THREE.MeshStandardMaterial({ color: 0x331d12, roughness: 0.72, metalness: 0.05 }),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);

    // Golden Mandala Center Rug
    const rug = new THREE.Mesh(
      new THREE.CircleGeometry(4.8, 48),
      new THREE.MeshStandardMaterial({ color: 0x7c2d12, roughness: 0.9 }),
    );
    rug.rotation.x = -Math.PI / 2;
    rug.position.set(0, 0.01, 2.2);
    scene.add(rug);

    const rugRing = new THREE.Mesh(
      new THREE.RingGeometry(4.55, 4.82, 48),
      new THREE.MeshStandardMaterial({
        color: 0xf59e0b,
        emissive: 0xb45309,
        emissiveIntensity: 0.35,
        roughness: 0.45,
      }),
    );
    rugRing.rotation.x = -Math.PI / 2;
    rugRing.position.set(0, 0.015, 2.2);
    scene.add(rugRing);

    // Pavilion Perimeter Walls & Wood Beams
    const wallMat = new THREE.MeshStandardMaterial({ color: 0x432012, roughness: 0.88 });
    const wallSpecs: Array<[number, number, number, number, number, number]> = [
      [46, 8.5, 0.5, 0, 4.25, -21],
      [46, 8.5, 0.5, 0, 4.25, 21],
      [0.5, 8.5, 46, -21, 4.25, 0],
      [0.5, 8.5, 46, 21, 4.25, 0],
    ];
    for (const [w, h, d, x, y, z] of wallSpecs) {
      const wall = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallMat);
      wall.position.set(x, y, z);
      scene.add(wall);
    }

    const ceiling = new THREE.Mesh(
      new THREE.PlaneGeometry(46, 46),
      new THREE.MeshStandardMaterial({ color: 0x1e0e07, roughness: 0.95 }),
    );
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.y = 8.4;
    scene.add(ceiling);

    // Illuminated Open Kitchen Pass on Back Wall
    const passGlow = new THREE.Mesh(
      new THREE.BoxGeometry(11, 2.6, 0.25),
      new THREE.MeshStandardMaterial({
        color: 0xfef3c7,
        emissive: 0xf59e0b,
        emissiveIntensity: 0.65,
      }),
    );
    passGlow.position.set(0, 2.5, -20.6);
    scene.add(passGlow);

    // Virtual Waiter Host Atrium
    const waiterGroup = createVirtualWaiterModel();
    waiterGroup.position.set(0, 0, 3.6);
    scene.add(waiterGroup);

    // Ambient floating golden steam/spice particles
    const particleCount = 90;
    const particlePositions = new Float32Array(particleCount * 3);
    for (let i = 0; i < particleCount; i++) {
      particlePositions[i * 3] = (Math.random() - 0.5) * 28;
      particlePositions[i * 3 + 1] = 0.8 + Math.random() * 4.5;
      particlePositions[i * 3 + 2] = (Math.random() - 0.5) * 28;
    }
    const particleGeo = new THREE.BufferGeometry();
    particleGeo.setAttribute("position", new THREE.BufferAttribute(particlePositions, 3));
    const particles = new THREE.Points(
      particleGeo,
      new THREE.PointsMaterial({
        color: 0xfde68a,
        size: 0.08,
        transparent: true,
        opacity: 0.55,
      }),
    );
    scene.add(particles);

    const clickableMeshes: Array<{
      object: THREE.Object3D;
      kind: "dish" | "waiter";
      itemId?: string;
    }> = [{ object: waiterGroup, kind: "waiter" }];

    const dishGroups: Array<{ item: PublicMenuItem; mesh: THREE.Group; baseY: number }> = [];

    const tableWoodMat = new THREE.MeshStandardMaterial({ color: 0x6b3519, roughness: 0.55 });
    const marbleTopMat = new THREE.MeshStandardMaterial({ color: 0xfaf5ef, roughness: 0.22 });
    const brassTrimMat = new THREE.MeshStandardMaterial({
      color: 0xd97706,
      metalness: 0.7,
      roughness: 0.28,
    });

    // Dynamic spotlight & floor halo that follow the active culinary station
    const activeHalo = new THREE.Mesh(
      new THREE.RingGeometry(1.75, 1.98, 40),
      new THREE.MeshStandardMaterial({
        color: 0xfbbf24,
        emissive: 0xf59e0b,
        emissiveIntensity: 0.95,
      }),
    );
    activeHalo.rotation.x = -Math.PI / 2;
    activeHalo.position.y = 0.02;
    scene.add(activeHalo);

    const activeSpot = new THREE.PointLight(0xfdba74, 3.0, 10);
    activeSpot.position.set(0, 3.3, 0);
    scene.add(activeSpot);

    for (const st of stations) {
      const stationGroup = new THREE.Group();
      stationGroup.position.copy(st.position);
      stationGroup.rotation.y = st.faceAngle;

      const tableBase = new THREE.Mesh(
        new THREE.BoxGeometry(st.tableWidth, 0.84, 1.5),
        tableWoodMat,
      );
      tableBase.position.y = 0.42;
      tableBase.castShadow = true;
      stationGroup.add(tableBase);

      const tableTop = new THREE.Mesh(
        new THREE.BoxGeometry(st.tableWidth + 0.16, 0.08, 1.66),
        marbleTopMat,
      );
      tableTop.position.y = 0.88;
      stationGroup.add(tableTop);

      const brassTrim = new THREE.Mesh(
        new THREE.BoxGeometry(st.tableWidth + 0.2, 0.035, 1.7),
        brassTrimMat,
      );
      brassTrim.position.y = 0.83;
      stationGroup.add(brassTrim);

      // Hanging pendant lantern
      const lantern = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.34, 16, 1, true), brassTrimMat);
      lantern.position.y = 3.55;
      stationGroup.add(lantern);

      const bulb = new THREE.Mesh(
        new THREE.SphereGeometry(0.1, 12, 12),
        new THREE.MeshStandardMaterial({
          color: 0xfef3c7,
          emissive: 0xf59e0b,
          emissiveIntensity: 1.15,
        }),
      );
      bulb.position.y = 3.44;
      stationGroup.add(bulb);

      scene.add(stationGroup);

      for (const entry of st.items) {
        const dishMesh = createDishMesh(entry.item);
        dishMesh.position.copy(entry.worldPos);
        scene.add(dishMesh);
        dishGroups.push({ item: entry.item, mesh: dishMesh, baseY: entry.worldPos.y });
        clickableMeshes.push({ object: dishMesh, kind: "dish", itemId: entry.item.id });
      }
    }

    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let isDragging = false;
    let dragDistance = 0;
    let lastX = 0;
    let lastY = 0;

    const onPointerDown = (e: PointerEvent) => {
      isDragging = true;
      dragDistance = 0;
      lastX = e.clientX;
      lastY = e.clientY;
      targetCameraPos.current = null;
      targetYaw.current = null;
      targetPitch.current = null;
    };

    const onPointerMove = (e: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      if (isDragging) {
        const dx = e.clientX - lastX;
        const dy = e.clientY - lastY;
        dragDistance += Math.hypot(dx, dy);
        lastX = e.clientX;
        lastY = e.clientY;
        yaw -= dx * 0.0045;
        pitch = Math.max(-0.68, Math.min(0.45, pitch - dy * 0.004));
      } else {
        raycaster.setFromCamera(pointer, camera);
        const hits = raycaster.intersectObjects(
          clickableMeshes.map((c) => c.object),
          true,
        );
        if (hits.length > 0) {
          const hitObj = hits[0]!.object;
          const match = clickableMeshes.find((c) => {
            let cur: THREE.Object3D | null = hitObj;
            while (cur) {
              if (cur === c.object) return true;
              cur = cur.parent;
            }
            return false;
          });
          renderer.domElement.style.cursor = match ? "pointer" : "grab";
          setHoveredItemId(match?.kind === "dish" ? (match.itemId ?? null) : null);
        } else {
          renderer.domElement.style.cursor = "grab";
          setHoveredItemId(null);
        }
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      if (!isDragging) return;
      isDragging = false;

      if (dragDistance < 8) {
        const rect = renderer.domElement.getBoundingClientRect();
        pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        raycaster.setFromCamera(pointer, camera);
        const hits = raycaster.intersectObjects(
          clickableMeshes.map((c) => c.object),
          true,
        );
        if (hits.length > 0) {
          const hitObj = hits[0]!.object;
          const match = clickableMeshes.find((c) => {
            let cur: THREE.Object3D | null = hitObj;
            while (cur) {
              if (cur === c.object) return true;
              cur = cur.parent;
            }
            return false;
          });
          if (match?.kind === "waiter") {
            onOpenWaiterRef.current();
          } else if (match?.kind === "dish" && match.itemId) {
            const found = itemById.get(match.itemId);
            if (found) onSelectItemRef.current(found);
          }
        }
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      keysPressed.current[e.code] = true;
      if (
        [
          "KeyW",
          "KeyA",
          "KeyS",
          "KeyD",
          "ArrowUp",
          "ArrowDown",
          "ArrowLeft",
          "ArrowRight",
        ].includes(e.code)
      ) {
        targetCameraPos.current = null;
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keysPressed.current[e.code] = false;
    };

    const onResize = () => {
      if (!container) return;
      camera.aspect = container.clientWidth / Math.max(1, container.clientHeight);
      camera.updateProjectionMatrix();
      renderer.setSize(container.clientWidth, container.clientHeight);
    };

    renderer.domElement.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("resize", onResize);

    let rafId = 0;
    const clock = new THREE.Clock();
    const projVec = new THREE.Vector3();
    let frameCounter = 0;

    const animate = () => {
      rafId = requestAnimationFrame(animate);
      const dt = Math.min(0.05, clock.getDelta());
      const elapsed = clock.elapsedTime;

      if (targetCameraPos.current) {
        camera.position.lerp(targetCameraPos.current, 0.085);
        if (targetYaw.current !== null) {
          // Shortest-angle interpolation
          const diff = Math.atan2(
            Math.sin(targetYaw.current - yaw),
            Math.cos(targetYaw.current - yaw),
          );
          yaw += diff * 0.1;
        }
        if (targetPitch.current !== null) {
          pitch += (targetPitch.current - pitch) * 0.1;
        }
        if (camera.position.distanceTo(targetCameraPos.current) < 0.08) {
          targetCameraPos.current = null;
          targetYaw.current = null;
          targetPitch.current = null;
        }
      }

      const speed = 5.4 * dt;
      const forward = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw));
      const right = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));

      if (keysPressed.current.KeyW || keysPressed.current.ArrowUp) {
        camera.position.addScaledVector(forward, speed);
      }
      if (keysPressed.current.KeyS || keysPressed.current.ArrowDown) {
        camera.position.addScaledVector(forward, -speed);
      }
      if (keysPressed.current.KeyA || keysPressed.current.ArrowLeft) {
        camera.position.addScaledVector(right, -speed);
      }
      if (keysPressed.current.KeyD || keysPressed.current.ArrowRight) {
        camera.position.addScaledVector(right, speed);
      }

      camera.position.x = Math.max(-19.0, Math.min(19.0, camera.position.x));
      camera.position.z = Math.max(-18.5, Math.min(19.0, camera.position.z));
      camera.position.y = 1.82;

      camera.quaternion.setFromEuler(new THREE.Euler(pitch, yaw, 0, "YXZ"));

      // Gentle floating particles
      const pAttr = particleGeo.getAttribute("position") as THREE.BufferAttribute;
      for (let i = 0; i < particleCount; i++) {
        let py = pAttr.getY(i) + dt * 0.25;
        if (py > 5.5) py = 0.8;
        pAttr.setY(i, py);
      }
      pAttr.needsUpdate = true;

      // Virtual Waiter breathing
      const waiterBody = waiterGroup.getObjectByName("waiter-avatar");
      if (waiterBody) {
        waiterBody.position.y = Math.sin(elapsed * 2.1) * 0.03;
        waiterBody.rotation.y = Math.sin(elapsed * 0.7) * 0.16;
      }

      // Highlight & rotate hovered or active station dishes
      const curHovered = hoveredItemIdRef.current;
      const curActiveStation = activeStationIdRef.current;
      const curMatches = matchingItemIdsRef.current;

      const activeStObj = stations.find((s) => s.category.id === curActiveStation);
      if (activeStObj) {
        activeHalo.visible = true;
        activeHalo.position.set(activeStObj.position.x, 0.02, activeStObj.position.z);
        activeSpot.position.set(activeStObj.position.x, 3.3, activeStObj.position.z);
      } else {
        activeHalo.visible = false;
      }

      for (const dg of dishGroups) {
        const isMatch = curMatches.has(dg.item.id);
        const isHovered = curHovered === dg.item.id;
        const targetScale = isHovered ? 1.24 : isMatch ? 1.0 : 0.72;
        dg.mesh.scale.lerp(new THREE.Vector3(targetScale, targetScale, targetScale), 0.14);
        dg.mesh.position.y = dg.baseY + (isHovered ? 0.09 + Math.sin(elapsed * 4) * 0.025 : 0);
        if (isHovered || dg.item.categoryId === curActiveStation) {
          dg.mesh.rotation.y += dt * (isHovered ? 1.5 : 0.45);
        }
      }

      renderer.render(scene, camera);

      // Update projected labels & nearest station every 3rd frame
      frameCounter++;
      if (frameCounter % 3 === 0 && container) {
        const w = container.clientWidth;
        const h = container.clientHeight;
        const nextLabels: ProjectedLabel[] = [];

        setCamHud({ x: camera.position.x, z: camera.position.z, yaw });

        // Detect closest station when manually roaming
        let resolvedActiveStation = curActiveStation;
        if (!targetCameraPos.current) {
          let closestId: string | null = null;
          let closestDist = 5.2;
          for (const st of stations) {
            const d = camera.position.distanceTo(st.position);
            if (d < closestDist) {
              closestDist = d;
              closestId = st.category.id;
            }
          }
          if (closestId && closestId !== curActiveStation) {
            resolvedActiveStation = closestId;
            setActiveStationId(closestId);
          }
        }

        // Virtual Waiter Label
        projVec.set(0, 2.25, 3.45).project(camera);
        if (projVec.z < 1 && camera.position.distanceTo(new THREE.Vector3(0, 1.5, 3.6)) < 18) {
          nextLabels.push({
            id: "waiter-label",
            kind: "waiter",
            title: "Virtual Waiter",
            x: (projVec.x * 0.5 + 0.5) * w,
            y: (-projVec.y * 0.5 + 0.5) * h,
          });
        }

        // Station Labels
        for (const st of stations) {
          const dist = camera.position.distanceTo(st.position);
          if (dist > 22) continue;
          projVec.set(st.position.x, 2.38, st.position.z).project(camera);
          if (projVec.z >= 1) continue;
          const sx = (projVec.x * 0.5 + 0.5) * w;
          const sy = (-projVec.y * 0.5 + 0.5) * h;
          if (sx < 10 || sx > w - 10 || sy < 10 || sy > h - 10) continue;
          nextLabels.push({
            id: `st-${st.category.id}`,
            kind: "station",
            title: st.category.name,
            subtitle: `${st.category.items.length} dishes`,
            x: sx,
            y: sy,
            highlighted: st.category.id === resolvedActiveStation,
            categoryId: st.category.id,
          });
        }

        // Dish floating pills for active/nearby station dishes only (prevents clutter!)
        for (const dg of dishGroups) {
          if (dg.item.categoryId !== resolvedActiveStation) continue;
          if (!curMatches.has(dg.item.id)) continue;
          const dist = camera.position.distanceTo(dg.mesh.position);
          if (dist > 8.5) continue;
          projVec
            .set(dg.mesh.position.x, dg.mesh.position.y + 0.36, dg.mesh.position.z)
            .project(camera);
          if (projVec.z >= 1) continue;
          const sx = (projVec.x * 0.5 + 0.5) * w;
          const sy = (-projVec.y * 0.5 + 0.5) * h;
          if (sx < 24 || sx > w - 24 || sy < 24 || sy > h - 24) continue;

          nextLabels.push({
            id: `dish-${dg.item.id}`,
            kind: "dish",
            title: dg.item.name,
            subtitle: dg.item.isSoldOut ? "Sold Out" : formatMoney(dg.item.price, currency),
            x: sx,
            y: sy,
            isVeg: dg.item.isVeg,
            isSoldOut: dg.item.isSoldOut || !dg.item.isAvailable,
            highlighted: curHovered === dg.item.id,
            item: dg.item,
          });
        }

        setLabels(nextLabels);
      }
    };

    animate();

    return () => {
      cancelAnimationFrame(rafId);
      renderer.domElement.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("resize", onResize);
      renderer.dispose();
    };
  }, [stations, currency, itemById]);

  if (webglError) {
    return (
      <div className="rounded-2xl border border-[#E6DCCF] bg-white p-8 text-center space-y-3">
        <p className="font-semibold text-[#1C1917]">
          3D WebGL context unavailable on this browser/device.
        </p>
        <p className="text-sm text-[#6B635B]">
          Switch to Menu Grid view in the top bar to browse and order all menu items.
        </p>
      </div>
    );
  }

  const bindWalkHold = (code: string) => ({
    onPointerDown: () => {
      targetCameraPos.current = null;
      keysPressed.current[code] = true;
    },
    onPointerUp: () => {
      keysPressed.current[code] = false;
    },
    onPointerLeave: () => {
      keysPressed.current[code] = false;
    },
  });

  return (
    <div className="space-y-4">
      {/* Search Teleport Chips when searching in 3D */}
      {searchMatches.length > 0 && (
        <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3 space-y-2">
          <p className="text-xs font-semibold text-[#9A3412] flex items-center gap-1.5">
            <MapPin className="h-3.5 w-3.5" />
            Quick 3D Jump — Select a matching dish to teleport & customize:
          </p>
          <div className="flex flex-wrap gap-2">
            {searchMatches.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => {
                  const st = stations.find((s) => s.category.id === m.categoryId);
                  if (st) visitStation(st);
                  onSelectItem(m);
                }}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#E6DCCF] bg-white px-3 py-1 text-xs font-medium hover:border-[#9A3412] cursor-pointer"
              >
                <span
                  className={`h-2 w-2 rounded-full ${m.isVeg ? "bg-[#15803D]" : "bg-[#B91C1C]"}`}
                />
                <span>{m.name}</span>
                <span className="font-bold text-[#9A3412] tabular-nums">
                  {formatMoney(m.price, currency)}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Station Promenade Quick-Walk Bar */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        <Button
          size="sm"
          variant="secondary"
          className="shrink-0"
          onClick={() =>
            walkToPosition(new THREE.Vector3(0, 1.82, 6.8), new THREE.Vector3(0, 1.4, 3.6))
          }
        >
          <Bot className="h-3.5 w-3.5 text-[#9A3412]" />
          Host &amp; Virtual Waiter
        </Button>
        {stations.map((st) => (
          <Button
            key={st.category.id}
            size="sm"
            variant={activeStationId === st.category.id ? "default" : "outline"}
            className="shrink-0"
            onClick={() => visitStation(st)}
          >
            <Compass className="h-3.5 w-3.5" />
            {st.category.name}
            <span className="ml-1 opacity-75 text-[10px]">({st.category.items.length})</span>
          </Button>
        ))}
      </div>

      {/* 3D WebGL Viewport + Radar Mini-Map + Projected Labels */}
      <div className="relative h-[54vh] min-h-[390px] max-h-[600px] w-full overflow-hidden rounded-2xl border border-[#E6DCCF] bg-[#21110a] shadow-xl select-none">
        <div
          ref={mountRef}
          className="h-full w-full"
          aria-label={`3D Dining Room for ${restaurantName}`}
        />

        {/* Projected Interactive Dish / Station / Waiter Labels */}
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          {labels.map((lbl) => {
            if (lbl.kind === "waiter") {
              return (
                <button
                  key={lbl.id}
                  type="button"
                  onClick={onOpenWaiter}
                  style={{ left: lbl.x, top: lbl.y }}
                  className="pointer-events-auto absolute -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#9A3412]/95 border border-amber-300/70 px-3 py-1.5 text-xs font-semibold text-white shadow-lg hover:bg-[#7C2D12] cursor-pointer flex items-center gap-1.5"
                >
                  <Sparkles className="h-3.5 w-3.5 text-amber-200" />
                  {lbl.title}
                </button>
              );
            }
            if (lbl.kind === "station") {
              const st = stations.find((s) => s.category.id === lbl.categoryId);
              return (
                <button
                  key={lbl.id}
                  type="button"
                  onClick={() => st && visitStation(st)}
                  style={{ left: lbl.x, top: lbl.y }}
                  className={`pointer-events-auto absolute -translate-x-1/2 -translate-y-1/2 rounded-lg border px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider backdrop-blur-xs cursor-pointer transition-transform ${
                    lbl.highlighted
                      ? "bg-[#9A3412]/95 border-amber-300 text-white scale-105"
                      : "bg-black/65 border-amber-200/35 text-amber-100 hover:bg-black/90"
                  }`}
                >
                  {lbl.title}
                </button>
              );
            }
            return (
              <button
                key={lbl.id}
                type="button"
                disabled={lbl.isSoldOut}
                onClick={() => lbl.item && onSelectItem(lbl.item)}
                style={{ left: lbl.x, top: lbl.y }}
                className={`pointer-events-auto absolute -translate-x-1/2 -translate-y-1/2 rounded-xl border px-2.5 py-1 text-left shadow-md transition-transform cursor-pointer ${
                  lbl.isSoldOut
                    ? "bg-stone-800/85 border-stone-600 text-stone-300 cursor-not-allowed"
                    : lbl.highlighted
                      ? "bg-[#9A3412] border-amber-200 text-white scale-110"
                      : "bg-white/95 border-[#E6DCCF] text-[#1C1917] hover:scale-105"
                }`}
              >
                <div className="flex items-center gap-1.5 whitespace-nowrap">
                  <span
                    className={`h-2 w-2 rounded-full ${
                      lbl.isVeg ? "bg-[#15803D]" : "bg-[#B91C1C]"
                    }`}
                  />
                  <span className="text-[11px] font-semibold">{lbl.title}</span>
                </div>
                <div className="text-[10px] font-bold tabular-nums opacity-90">{lbl.subtitle}</div>
              </button>
            );
          })}
        </div>

        {/* Interactive Floor Radar Mini-Map (Top-Right) */}
        <div className="hidden sm:block absolute top-3 right-3 rounded-xl border border-amber-200/30 bg-black/70 p-2.5 backdrop-blur-xs">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-amber-200 mb-1.5">
            Floor Radar (Tap Dot)
          </p>
          <div className="relative h-28 w-28 rounded-lg border border-white/15 bg-[#21110a]/90 overflow-hidden">
            {/* Virtual Waiter Podium Dot */}
            <button
              type="button"
              title="Walk to Virtual Waiter"
              onClick={() =>
                walkToPosition(new THREE.Vector3(0, 1.82, 6.8), new THREE.Vector3(0, 1.4, 3.6))
              }
              style={{
                left: `${((0 + 21) / 42) * 100}%`,
                top: `${((3.6 + 21) / 42) * 100}%`,
              }}
              className="absolute -translate-x-1/2 -translate-y-1/2 h-3 w-3 rounded-full bg-amber-400 border border-white cursor-pointer"
            />
            {/* Station Dots */}
            {stations.map((st) => {
              const px = ((st.position.x + 21) / 42) * 100;
              const py = ((st.position.z + 21) / 42) * 100;
              const isAct = st.category.id === activeStationId;
              return (
                <button
                  key={st.category.id}
                  type="button"
                  title={st.category.name}
                  onClick={() => visitStation(st)}
                  style={{ left: `${px}%`, top: `${py}%` }}
                  className={`absolute -translate-x-1/2 -translate-y-1/2 rounded-full transition-all cursor-pointer ${
                    isAct
                      ? "h-3 w-3 bg-[#ea580c] ring-2 ring-amber-200"
                      : "h-2 w-2 bg-orange-200/75 hover:bg-white"
                  }`}
                />
              );
            })}
            {/* User Avatar Live Position */}
            <div
              style={{
                left: `${((camHud.x + 21) / 42) * 100}%`,
                top: `${((camHud.z + 21) / 42) * 100}%`,
              }}
              className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 h-2.5 w-2.5 rounded-full bg-emerald-400 ring-2 ring-white"
            />
          </div>
        </div>

        {/* Bottom HUD Instructions + Roam Pad */}
        <div className="pointer-events-none absolute bottom-3 left-3 right-3 flex items-end justify-between gap-3">
          <div className="rounded-xl bg-black/70 px-3 py-2 text-[11px] text-orange-100 backdrop-blur-xs">
            <p className="font-semibold">
              {activeStation ? `At Counter: ${activeStation.category.name}` : "Interactive 3D Room"}
            </p>
            <p className="opacity-85">
              Drag to look · WASD / Pad to roam · Tap any 3D dish or select from the tasting tray
              below
            </p>
          </div>

          <div className="pointer-events-auto grid grid-cols-3 gap-1 rounded-xl bg-black/65 p-1.5 backdrop-blur-xs">
            <div />
            <button
              type="button"
              aria-label="Walk forward"
              {...bindWalkHold("KeyW")}
              className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/15 text-white hover:bg-white/25 cursor-pointer"
            >
              <MoveUp className="h-4 w-4" />
            </button>
            <div />
            <button
              type="button"
              aria-label="Walk left"
              {...bindWalkHold("KeyA")}
              className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/15 text-white hover:bg-white/25 cursor-pointer"
            >
              <MoveLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              aria-label="Walk backward"
              {...bindWalkHold("KeyS")}
              className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/15 text-white hover:bg-white/25 cursor-pointer"
            >
              <MoveDown className="h-4 w-4" />
            </button>
            <button
              type="button"
              aria-label="Walk right"
              {...bindWalkHold("KeyD")}
              className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/15 text-white hover:bg-white/25 cursor-pointer"
            >
              <MoveRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Interactive Active Station Tasting Tray — Guaranteed Easy Dish Selection */}
      {activeStation && (
        <div className="rounded-2xl border border-[#E6DCCF] bg-white p-4 shadow-xs space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#F6EFE6] text-[#9A3412]">
                <Utensils className="h-4 w-4" />
              </div>
              <div>
                <h2 className="font-bold text-base text-[#1C1917]">
                  {activeStation.category.name} Tasting Counter
                </h2>
                {activeStation.category.description && (
                  <p className="text-xs text-[#6B635B]">{activeStation.category.description}</p>
                )}
              </div>
            </div>
            <Badge>{activeStationFilteredItems.length} available dishes</Badge>
          </div>

          {activeStationFilteredItems.length === 0 ? (
            <p className="text-xs text-[#6B635B] py-2">
              No dishes at this counter match your current dietary/search filter.
            </p>
          ) : (
            <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {activeStationFilteredItems.map((item) => {
                const unavailable = !item.isAvailable || item.isSoldOut;
                return (
                  <button
                    key={item.id}
                    type="button"
                    disabled={unavailable}
                    onMouseEnter={() => setHoveredItemId(item.id)}
                    onMouseLeave={() => setHoveredItemId(null)}
                    onClick={() => onSelectItem(item)}
                    className={`flex items-center justify-between gap-3 rounded-xl border p-3 text-left transition-all cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed ${
                      hoveredItemId === item.id
                        ? "border-[#9A3412] bg-[#FCF9F4] shadow-xs"
                        : "border-[#E6DCCF] bg-[#FCF9F4]/60 hover:border-[#9A3412]"
                    }`}
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`h-2.5 w-2.5 rounded-full shrink-0 ${
                            item.isVeg ? "bg-[#15803D]" : "bg-[#B91C1C]"
                          }`}
                        />
                        <span className="font-semibold text-sm text-[#1C1917] truncate">
                          {item.name}
                        </span>
                        {item.isPopular && (
                          <Flame className="h-3.5 w-3.5 text-[#D97706] shrink-0" />
                        )}
                      </div>
                      {item.description && (
                        <p className="text-[11px] text-[#6B635B] line-clamp-1">
                          {item.description}
                        </p>
                      )}
                      <p className="text-xs font-bold text-[#9A3412] tabular-nums">
                        {unavailable
                          ? item.isSoldOut
                            ? "Sold Out"
                            : "Unavailable"
                          : formatMoney(item.price, currency)}
                        {item.variants.length > 0 ? " · Options" : ""}
                      </p>
                    </div>
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#9A3412] text-white">
                      <Plus className="h-4 w-4" />
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
