import { useEffect, useRef, useState } from "react";
import { Rotate3D } from "lucide-react";
export function Vault() {
  const ref = useRef<HTMLDivElement>(null);
  const [ready, set] = useState(false);
  useEffect(() => {
    const host = ref.current!;
    let cleanup = () => {},
      gone = false;
    const observer = new IntersectionObserver(
      async (rows) => {
        if (!rows[0].isIntersecting) return;
        observer.disconnect();
        try {
          const T = await import("three");
          if (gone) return;
          const renderer = new T.WebGLRenderer({
            alpha: true,
            antialias: true,
          });
          renderer.setPixelRatio(Math.min(2, window.devicePixelRatio));
          const scene = new T.Scene(),
            cam = new T.PerspectiveCamera(35, 1, 0.1, 100);
          cam.position.set(0, 2, 9);
          cam.lookAt(0, 0.2, 0);
          const world = new T.Group();
          scene.add(world);
          const objects: {
            geometry: { dispose: () => void };
            material: { dispose: () => void };
          }[] = [];
          function block(
            w: number,
            h: number,
            d: number,
            x: number,
            y: number,
            z: number,
            color: string,
            outline = true,
          ) {
            const shape = new T.BoxGeometry(w, h, d);
            const mat = new T.MeshStandardMaterial({ color, roughness: 0.68 });
            const mesh = new T.Mesh(shape, mat);
            mesh.position.set(x, y, z);
            world.add(mesh);
            objects.push(mesh);
            if (outline) {
              const lines = new T.LineSegments(
                new T.EdgesGeometry(shape),
                new T.LineBasicMaterial({ color: "#171613" }),
              );
              mesh.add(lines);
              objects.push(lines);
            }
            return mesh;
          }
          block(2.85, 2, 2.15, 0, -0.55, 0, "#ff5734");
          block(3.15, 0.36, 2.39, 0, 0.55, 0, "#ff8046");
          block(1.98, 0.02, 0.35, 0, 0.74, 0, "#171613");
          const card = block(1.52, 1.36, 0.07, 0, 1.58, 0, "#ebff75");
          function tick(w: number, x: number, y: number, rot: number) {
            const bar = block(w, 0.145, 0.03, x, y, 0.06, "#171613", false);
            bar.rotation.z = rot;
            card.add(bar);
          }
          tick(0.45, -0.25, -0.12, -0.72);
          tick(0.87, 0.135, 0.015, 0.8);
          for (const x of [-0.5, 0.5])
            block(0.18, 0.46, 0.1, x, -0.25, 1.12, "#181611", false);
          const smile = new T.Mesh(
            new T.TorusGeometry(0.46, 0.062, 14, 40, Math.PI),
            new T.MeshBasicMaterial({ color: "#181611" }),
          );
          smile.rotation.z = Math.PI;
          smile.position.set(0, -0.64, 1.1);
          world.add(smile);
          objects.push(smile);
          scene.add(new T.HemisphereLight(0xfffaff, 0xffdcbb, 2.1));
          const sun = new T.DirectionalLight(0xffffff, 2.3);
          sun.position.set(4, 7, 6);
          scene.add(sun);
          const resize = new ResizeObserver(() => {
            if (!host.clientHeight) return;
            cam.aspect = host.clientWidth / host.clientHeight;
            cam.position.z = Math.max(9, 7 / cam.aspect);
            cam.updateProjectionMatrix();
            renderer.setSize(host.clientWidth, host.clientHeight);
            renderer.render(scene, cam);
          });
          resize.observe(host);
          let angle = -0.48,
            tilt = 0.09,
            start = 0,
            raf = 0,
            visible = true;
          const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
          const pointer = (e: PointerEvent) => {
            if (!reduce) {
              const bounds = host.getBoundingClientRect();
              angle = ((e.clientX - bounds.left) / bounds.width) * 3 - 1.5;
              tilt = (e.clientY - bounds.top) / bounds.height - 0.4;
            }
          };
          const leave = () => {
            angle = -0.48;
            tilt = 0.09;
          };
          const enter = () => {
            if (!reduce) start = performance.now();
          };
          const view = new IntersectionObserver((rows) => {
            visible = rows[0].isIntersecting;
          });
          view.observe(host);
          function frame(t: number) {
            if (gone) return;
            if (visible) {
              const k =
                !reduce && start && t - start < 1200
                  ? Math.sin(((t - start) * Math.PI) / 1200)
                  : 0;
              world.rotation.y += (angle - world.rotation.y) * 0.07;
              world.rotation.x += (tilt - world.rotation.x) * 0.07;
              world.rotation.z = reduce
                ? -0.07
                : Math.sin(t / 1400) * 0.065 - 0.05;
              card.position.y =
                1.66 + (reduce ? 0 : Math.sin(t / 400) * 0.12) - k * 1.82;
              card.rotation.z = (1 - k) * -0.11;
              renderer.render(scene, cam);
            }
            if (!reduce) raf = requestAnimationFrame(frame);
          }
          host.appendChild(renderer.domElement);
          host.addEventListener("pointermove", pointer);
          host.addEventListener("pointerleave", leave);
          host.addEventListener("click", enter);
          set(true);
          raf = requestAnimationFrame(frame);
          cleanup = () => {
            cancelAnimationFrame(raf);
            resize.disconnect();
            view.disconnect();
            objects.forEach((o) => {
              o.geometry.dispose();
              o.material.dispose();
            });
            renderer.dispose();
            renderer.domElement.remove();
            host.removeEventListener("pointermove", pointer);
            host.removeEventListener("pointerleave", leave);
            host.removeEventListener("click", enter);
          };
        } catch {
          set(false);
        }
      },
      { rootMargin: "180px" },
    );
    observer.observe(host);
    return () => {
      gone = true;
      observer.disconnect();
      cleanup();
    };
  }, []);
  return (
    <div
      className="vault3d"
      ref={ref}
      aria-label="Interactive ballot box illustration"
    >
      {!ready && <img src="/buddy.svg" alt="" />}
      <span className="turn">
        <Rotate3D size={17} /> {ready ? "MOVE & TAP" : "VETO CLUB"}
      </span>
    </div>
  );
}
