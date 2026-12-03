<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Package\StorePackageRequest;
use App\Http\Requests\Package\UpdatePackageRequest;
use App\Http\Resources\PackageResource;
use App\Http\Traits\ApiResponse;
use App\Models\Package;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

class PackageController extends Controller
{
    use ApiResponse;

    public function index(Request $request): JsonResponse
    {
        $query = Package::query();

        if ($search = $request->string('search')->trim()->value()) {
            $query->where(function ($q) use ($search) {
                $q->where('name', 'like', "%{$search}%")
                    ->orWhere('slug', 'like', "%{$search}%")
                    ->orWhere('description', 'like', "%{$search}%");
            });
        }

        if ($request->has('is_active') && $request->input('is_active') !== '') {
            $query->where('is_active', filter_var($request->input('is_active'), FILTER_VALIDATE_BOOLEAN));
        }

        $perPage = min(max((int) $request->input('per_page', 15), 1), 100);
        $paginator = $query->orderBy('price')->paginate($perPage);

        return $this->paginated($paginator, PackageResource::collection($paginator->items()));
    }

    public function store(StorePackageRequest $request): JsonResponse
    {
        $data = $request->validated();
        $data['slug'] = $data['slug'] ?? $this->uniqueSlug($data['name']);
        $data['is_active'] = $data['is_active'] ?? true;

        $package = Package::create($data);

        return $this->success(new PackageResource($package), 'Package created successfully.', 201);
    }

    public function show(Package $package): JsonResponse
    {
        return $this->success(new PackageResource($package));
    }

    public function update(UpdatePackageRequest $request, Package $package): JsonResponse
    {
        $data = $request->validated();

        if (isset($data['name']) && ! isset($data['slug'])) {
            // Keep existing slug unless explicitly changed
        }

        $package->update($data);

        return $this->success(new PackageResource($package->fresh()), 'Package updated successfully.');
    }

    public function destroy(Package $package): JsonResponse
    {
        if ($package->purchases()->exists()) {
            return $this->error('Cannot delete a package that has existing purchases. Deactivate it instead.', 422);
        }

        $package->delete();

        return $this->success(null, 'Package deleted successfully.');
    }

    private function uniqueSlug(string $name): string
    {
        $base = Str::slug($name);
        $slug = $base;
        $counter = 1;

        while (Package::where('slug', $slug)->exists()) {
            $slug = "{$base}-{$counter}";
            $counter++;
        }

        return $slug;
    }
}
