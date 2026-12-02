<?php

namespace App\Http\Controllers\Settings;

use App\Http\Controllers\Controller;
use App\Http\Requests\Settings\ProfileUpdateRequest;
use Illuminate\Contracts\Auth\MustVerifyEmail;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use App\Models\DOC;
use App\Models\FileChunkQuestion;
use App\Models\DOCX;
use App\Models\PDF;
use App\Models\PPT;
use App\Models\PPTX;
use App\Models\User;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Storage;
use Inertia\Inertia;
use Inertia\Response;

class ProfileController extends Controller
{
    private const FILE_MODELS = [PDF::class, PPT::class, PPTX::class, DOC::class, DOCX::class];
    private const STORED_PATH_COLUMNS = ['stored_text_file_path', 'stored_pdf_file_path'];

    /**
     * Show the user's profile settings page.
     */
    public function edit(Request $request): Response
    {
        return Inertia::render('settings/profile', [
            'mustVerifyEmail' => $request->user() instanceof MustVerifyEmail,
            'status' => $request->session()->get('status'),
        ]);
    }

    /**
     * Update the user's profile settings.
     */
    public function update(ProfileUpdateRequest $request): RedirectResponse
    {
        $request->user()->fill($request->validated());

        if ($request->user()->isDirty('email')) {
            $request->user()->email_verified_at = null;
        }

        $request->user()->save();

        return to_route('profile.edit');
    }

    /**
     * Delete the user's account.
     */
    public function destroy(Request $request): RedirectResponse
    {
        $request->validate([
            'password' => ['required', 'current_password'],
        ]);

        $user = $request->user();

        // Collected now but deleted only after the rows are gone, so a failure in between can't leave
        // database records pointing at files that no longer exist.
        $storedPaths = $this->storedPaths($user);

        // The chunk table's user FK is set-null and file_id is polymorphic, so chunks (and their
        // questions, which cascade) would otherwise be left behind with no owner.
        FileChunkQuestion::where('user_id', $user->id)->delete();

        // Sign the web guard out before the row disappears so the session can't outlive the account.
        Auth::guard('web')->logout();
        $user->tokens()->delete();
        $user->delete();

        $request->session()->invalidate();
        $request->session()->regenerateToken();

        $this->deleteStoredFiles($storedPaths);

        return redirect('/');
    }

    /**
     * Remove the user's uploaded and extracted files from storage; the DB rows cascade on user delete.
     */
    private function storedPaths(User $user): array
    {
        $paths = [];
        foreach (self::FILE_MODELS as $modelClass) {
            foreach ($modelClass::where('user_id', $user->id)->get() as $file) {
                foreach (self::STORED_PATH_COLUMNS as $column) {
                    if (!empty($file->{$column})) {
                        $paths[] = $file->{$column};
                    }
                }
            }
        }

        return $paths;
    }

    /** @param list<string> $paths */
    private function deleteStoredFiles(array $paths): void
    {
        foreach ($paths as $path) {
            try {
                Storage::delete($path);
            } catch (\Throwable $e) {
                // The account is already gone; a leftover file is logged for cleanup rather than failing the request.
                Log::warning('Could not delete a stored file after account deletion', ['path' => $path, 'error' => $e->getMessage()]);
            }
        }
    }
}
