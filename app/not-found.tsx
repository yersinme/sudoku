import Link from "next/link";

export default function NotFound() {
  return (
    <div className="stage" data-level="expert">
      <main className="mx-auto max-w-md px-5 py-20 text-center">
        <h1 className="text-3xl font-black">Такой страницы нет</h1>
        <Link href="/" className="chunky chunky-gold mt-8 inline-block px-8 py-4">
          На главную
        </Link>
      </main>
    </div>
  );
}
