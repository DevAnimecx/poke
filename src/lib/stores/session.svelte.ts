/** Tracks "files processed this session" for the home page stat badge. */
class SessionStore {
	files = $state(0);
	bytesSaved = $state(0);
	added(n = 1) {
		this.files += n;
	}
	saved(n: number) {
		if (n > 0) this.bytesSaved += n;
	}
}
export const session = new SessionStore();
