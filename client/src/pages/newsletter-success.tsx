import { useEffect, useRef } from 'react';
import confetti from 'canvas-confetti';
import { useLocation } from 'wouter';
import { Button } from '@/components/ui/button';

export default function NewsletterSuccess() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [, setLocation] = useLocation();

  useEffect(() => {
    // Create full-screen fireworks
    const duration = 15 * 1000;
    const animationEnd = Date.now() + duration;
    let skew = 1;

    function randomInRange(min: number, max: number) {
      return Math.random() * (max - min) + min;
    }

    function fireworks() {
      const timeLeft = animationEnd - Date.now();
      const ticks = Math.max(200, 500 * (timeLeft / duration));
      skew = Math.max(0.8, skew - 0.001);

      confetti({
        particleCount: 3,
        startVelocity: 55,
        spread: 360,
        origin: {
          x: Math.random(),
          y: Math.random() - 0.2
        },
        colors: ['#FF9999', '#99FFFF', '#FFFF99', '#99FF99', '#FF99FF'],
        ticks: ticks,
        gravity: 1.2,
        scalar: 2.5,
        drift: 0,
        zIndex: 100
      });

      confetti({
        particleCount: 2,
        startVelocity: 45,
        spread: 80,
        origin: {
          x: randomInRange(0.1, 0.9),
          y: Math.random() - 0.2
        },
        colors: ['#FFD700', '#FFA500', '#FF4500', '#FF6347'],
        ticks: ticks,
        gravity: 1.2,
        scalar: 3,
        drift: 0,
        zIndex: 100
      });

      if (timeLeft > 0) {
        requestAnimationFrame(fireworks);
      }
    }

    fireworks();

    // Cleanup function
    return () => {
      confetti.reset();
    };
  }, []);

  return (
    <div className="h-screen w-screen flex flex-col items-center justify-center bg-gradient-to-br from-pink-100 via-purple-50 to-blue-100 relative overflow-hidden">
      <canvas
        ref={canvasRef}
        className="fixed inset-0 w-full h-full pointer-events-none z-10"
      ></canvas>
      
      <div className="relative z-20 text-center p-8 bg-white/80 rounded-xl shadow-[8px_8px_0_0_#000] border-4 border-black max-w-md">
        <h1 className="text-4xl font-bold mb-6 text-purple-900">Awesome! 🎉</h1>
        <p className="text-xl mb-8">
          Thanks for subscribing to our newsletter! Get ready for procrastination gold delivered to your inbox.
        </p>
        <Button 
          className="bg-[#94E8B4] text-black hover:bg-[#7AD294] border-4 border-black shadow-[4px_4px_0_0_#000] font-medium px-6 py-3"
          onClick={() => setLocation('/')}
        >
          Back to Procrastinating
        </Button>
      </div>
    </div>
  );
}