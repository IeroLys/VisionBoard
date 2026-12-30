/** Loading placeholder in the same layout as the app pages. */
export default function PageSkeleton({ cards = 3 }: { cards?: number }) {
  return (
    <div
      className="min-h-[100dvh] bg-gray-50 flex flex-col items-center px-[clamp(1rem,3vw,3rem)] pt-[clamp(1.5rem,4vh,3rem)] pb-[clamp(1rem,2.5vh,2rem)]"
      aria-busy="true"
    >
      <span className="sr-only">Загрузка...</span>
      <div className="w-full max-w-[clamp(1000px,80vw,1800px)] flex flex-col gap-[clamp(1rem,2.2vh,2rem)] animate-pulse">
        <div className="w-full h-[clamp(120px,16vh,170px)] bg-overcast-sky rounded-[20px] px-[clamp(1rem,2.4vw,2.5rem)] py-[clamp(0.75rem,2vh,2rem)] flex flex-col justify-center gap-3">
          <div className="h-4 w-40 bg-white/70 rounded-full" />
          <div className="h-8 w-64 bg-white/70 rounded-full" />
        </div>
        <div className="w-full min-h-[clamp(320px,55vh,650px)] bg-white rounded-[20px] border border-main px-[clamp(1rem,2.5vw,2rem)] py-[clamp(0.75rem,2vh,2rem)] flex justify-center">
          <div className="w-full max-w-[clamp(800px,60vw,1300px)] grid grid-cols-1 md:grid-cols-2 gap-[clamp(0.5rem,1.2vh,1rem)] content-start">
            {Array.from({ length: cards }).map((_, i) => (
              <div
                key={i}
                className="bg-overcast-sky rounded-[15px] h-[clamp(95px,16vh,160px)]"
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}