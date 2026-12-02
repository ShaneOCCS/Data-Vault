package handlers

import (
	"context"
	"log"
	"net/http"
	"time"
)

// healthCheckTimeout bounds how long the health check waits on the
// database. A monitor or load balancer polling this endpoint needs a fast
// answer, and a database that takes longer than this to answer a ping is
// effectively unavailable to real requests too.
const healthCheckTimeout = 2 * time.Second

// Health reports whether this server can do its job: it is running and can
// reach the database. It answers 200 {"status":"ok"} or
// 503 {"status":"unavailable"}, so deploy scripts, uptime monitors and the
// frontend can all tell "up" from "down" with one cheap GET.
//
// It needs no session and isn't rate limited (it checks no secret), and it
// reveals nothing beyond up/down: the real database error goes to the
// process log only, the same rule serverError follows.
func (s *Server) Health(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Cache-Control", "no-store")

	ctx, cancel := context.WithTimeout(r.Context(), healthCheckTimeout)
	defer cancel()
	if err := s.Store.Ping(ctx); err != nil {
		log.Printf("health: database ping failed: %v", err)
		writeJSON(w, http.StatusServiceUnavailable, map[string]string{
			"status": "unavailable",
			"error":  "service temporarily unavailable",
		})
		return
	}
	writeJSON(w, http.StatusOK, map[string]string{"status": "ok"})
}
