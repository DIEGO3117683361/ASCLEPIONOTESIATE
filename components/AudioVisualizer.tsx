import React, { useRef, useEffect } from 'react';

interface AudioVisualizerProps {
  stream: MediaStream;
}

const AudioVisualizer: React.FC<AudioVisualizerProps> = ({ stream }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animationFrameIdRef = useRef<number | null>(null);

  useEffect(() => {
    if (!stream || !canvasRef.current) return;

    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
    const source = audioContext.createMediaStreamSource(stream);
    const analyser = audioContext.createAnalyser();
    analyser.fftSize = 256;
    source.connect(analyser);

    const bufferLength = analyser.frequencyBinCount;
    const dataArray = new Uint8Array(bufferLength);
    
    let particles: Particle[] = [];
    const particleCount = 100;

    class Particle {
      x: number;
      y: number;
      size: number;
      speedY: number;
      color: string;
      canvasHeight: number;

      constructor(canvasWidth: number, canvasHeight: number) {
        this.x = Math.random() * canvasWidth;
        this.y = Math.random() * canvasHeight + canvasHeight;
        this.size = Math.random() * 2 + 1;
        this.speedY = Math.random() * 2 + 1;
        this.color = 'hsl(210, 100%, 50%)';
        this.canvasHeight = canvasHeight;
      }

      update(energy: number) {
        this.y -= this.speedY + (energy / 20);
        if (this.y < -this.size) {
          this.y = this.canvasHeight + this.size;
          this.x = Math.random() * this.canvasHeight * 2;
        }
      }

      draw(context: CanvasRenderingContext2D, energy: number) {
        // Aumentamos la opacidad base para que las partículas sean más visibles
        const opacity = Math.min(0.4 + (energy / 120), 1);
        context.fillStyle = this.color.replace(')', `, ${opacity})`).replace('hsl', 'hsla');
        context.beginPath();
        context.arc(this.x, this.y, this.size, 0, Math.PI * 2);
        context.fill();
      }
    }
    
    const initParticles = () => {
        particles = [];
        for(let i = 0; i < particleCount; i++) {
            particles.push(new Particle(canvas.width, canvas.height));
        }
    }

    const resizeCanvas = () => {
        const parent = canvas.parentElement;
        if(parent) {
            canvas.width = parent.clientWidth;
            canvas.height = parent.clientHeight;
            initParticles();
        }
    };
    
    window.addEventListener('resize', resizeCanvas);
    resizeCanvas();

    const animate = () => {
      analyser.getByteFrequencyData(dataArray);
      let sum = 0;
      for (let i = 0; i < bufferLength; i++) {
        sum += dataArray[i];
      }
      const average = sum / bufferLength;

      ctx.clearRect(0, 0, canvas.width, canvas.height);
      
      particles.forEach(particle => {
          particle.update(average);
          particle.draw(ctx, average);
      });

      animationFrameIdRef.current = requestAnimationFrame(animate);
    };

    animate();

    return () => {
      if (animationFrameIdRef.current) {
        cancelAnimationFrame(animationFrameIdRef.current);
      }
      audioContext.close();
      window.removeEventListener('resize', resizeCanvas);
    };
  }, [stream]);

  return <canvas ref={canvasRef} className="absolute inset-0 w-full h-full" />;
};

export default AudioVisualizer;