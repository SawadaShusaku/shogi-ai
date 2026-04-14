export default function NotFound() {
  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-gray-50">
      <div className="w-full max-w-md mx-4 bg-white rounded-lg shadow p-6">
        <div className="flex mb-4 gap-2 items-center">
          <span className="text-2xl text-red-500">⚠</span>
          <h1 className="text-2xl font-bold text-gray-900">404 Page Not Found</h1>
        </div>
        <p className="mt-4 text-sm text-gray-600">
          ページが見つかりませんでした。
        </p>
      </div>
    </div>
  );
}
