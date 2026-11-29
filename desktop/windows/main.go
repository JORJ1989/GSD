// GSD for Windows: a small local web server with the whole app built in.
// It serves GSD on http://127.0.0.1:17325 (only this computer can reach it) and opens it in the default browser.
// The port never changes, so the browser keeps your GSD data between launches. Nothing is sent to the internet.
// Build: copy the app into ./app (tools/build-windows.sh does this), then: GOOS=windows GOARCH=amd64 go build -o GSD.exe
package main

import (
	"embed"
	"fmt"
	"io/fs"
	"net"
	"net/http"
	"os"
	"os/exec"
	"runtime"
	"strings"
	"time"
)

//go:embed all:app
var appFiles embed.FS

const port = "17325"

func openBrowser(url string) {
	var cmd *exec.Cmd
	switch runtime.GOOS {
	case "windows":
		cmd = exec.Command("rundll32", "url.dll,FileProtocolHandler", url)
	case "darwin":
		cmd = exec.Command("open", url)
	default:
		cmd = exec.Command("xdg-open", url)
	}
	_ = cmd.Start()
}

func main() {
	url := "http://127.0.0.1:" + port + "/"
	sub, err := fs.Sub(appFiles, "app")
	if err != nil {
		fmt.Println("The app files are missing from this build:", err)
		os.Exit(1)
	}
	ln, err := net.Listen("tcp", "127.0.0.1:"+port)
	if err != nil {
		// GSD is probably already running: just open it again.
		if c, e := net.DialTimeout("tcp", "127.0.0.1:"+port, time.Second); e == nil {
			c.Close()
			openBrowser(url)
			return
		}
		fmt.Println("Could not start GSD on port " + port + ": " + err.Error())
		fmt.Println("Another program may be using that port. Press Enter to close.")
		fmt.Scanln()
		os.Exit(1)
	}
	files := http.FileServer(http.FS(sub))
	handler := http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Cache-Control", "no-cache")
		w.Header().Set("X-Content-Type-Options", "nosniff")
		if strings.HasSuffix(r.URL.Path, ".js") {
			w.Header().Set("Content-Type", "text/javascript; charset=utf-8")
		}
		files.ServeHTTP(w, r)
	})
	fmt.Println("GSD is running at " + url)
	fmt.Println("It works offline and only this computer can reach it.")
	fmt.Println("Keep this window open while you use GSD. Close it to stop GSD.")
	go func() { time.Sleep(300 * time.Millisecond); openBrowser(url) }()
	if err := http.Serve(ln, handler); err != nil {
		fmt.Println("GSD stopped:", err)
	}
}
