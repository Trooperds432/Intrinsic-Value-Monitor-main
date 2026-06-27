# Value Investing Program

A repository scripts that fetch financial data, and determine the instrinsic value of a stock based on a Graham model. A simulated porfolio of holdings is created where stocks are bought if their market value falls below half of the calculated instrinsic value. The notebooks use AlphaVantage to fetch historical price and earnings data and then compute metrics such as TTM EPS values. There's also a backtest notebook that runs strategy simulations and generates plots.


## Contents

- `1-produce_data.ipynb` — Downloads stock price and earnings data using AlphaVantage, compiles it into CSVs, and computes metrics like TTM EPS and intrinsic value.
- `2-backtest.ipynb` — Uses compiled CSVs to run a backtest strategy and output equity/returns plots.
- `stock_list.txt` — Put a newline-separated list of tickers here for the data fetch and compilation steps.
- `config.json.example` — Example file that shows how to set the AlphaVantage API key. Copy this to `config.json`, keep your `config.json` local, and do not commit it to source control.
- `compiled/` — Output compiled CSV files (one per ticker).
- `output/` — Contains daily, quarterly, and annual CSVs produced by the notebooks.
- `repo_photos/` — Example images and plots used for demonstration in the README.


## Quick Start (High-level) 

1. Add your AlphaVantage API key by copying the example and editing locally:

```bash
cp config.json.example config.json
# Edit config.json and replace the placeholder value with your real key
```

Example `config.json` content (which should be local and not committed):

```json
{
  "ALPHAVANTAGE_KEY": "YOUR_API_KEY_HERE"
}
```

2. Add the tickers you want to analyze to `stock_list.txt`, one ticker per line. Comment lines using `#` if you want to temporarily disable a symbol.

3. Install dependencies and run the notebooks:
- Open `1-produce_data.ipynb` and run it to create CSVs in `output/` and `compiled/`.
- Once data is compiled, open `2-backtest.ipynb` and run it to generate backtest plots and results.


## System Requirements & Setup

The notebooks are written for Python 3.10+ and expect common scientific modules.

Suggested steps (macOS / Linux / WSL):

```bash
python3 -m venv venv
source venv/bin/activate
python -m pip install --upgrade pip
pip install -r requirements.txt
```

If you don't have a `requirements.txt` already, install these packages:

```bash
pip install pandas numpy matplotlib requests alpha_vantage jupyterlab
```

If you run into video or external plotting features that require `ffmpeg`, see the Troubleshooting section below.


## Running the Notebooks — step-by-step

1. Configure `config.json` (AlphaVantage API key) and `stock_list.txt`:
- Copy `config.json.example` to `config.json` and edit it locally to add your API key:

```bash
cp config.json.example config.json
# Edit config.json and replace the placeholder with your real key
```

- Add the tickers you want to the `stock_list.txt` file, one ticker per line. Example:
```
AAPL
MSFT
TSLA
```

2. Run the data producer notebook (`1-produce_data.ipynb`):
- The notebook has three main sections:
  - Download daily price data and EPS (quarterly & annual) for tickers
  - Compile daily price + EPS into a single CSV per ticker in `compiled/`
  - Compute metrics like TTM EPS and Graham intrinsic value and re-write the compiled CSVs

Running the entire notebook produces `daily`, `eps_annual`, `eps_quarter`, and `compiled` files in the `output/` and `compiled/` folders.

3. Run the backtest notebook (`2-backtest.ipynb`):
- The notebook loads compiled CSVs in the `compiled/` directory and simulates trades and the strategy.
- It outputs `backtest_equity_curve.csv`, `backtest_trades_curve.csv`, and plot images in `repo_photos` or `results/`.


## Example repo images

At the top of this README, you can display an example result such as `repo_photos/backtest-plot.png`.

![Backtest Plot](repo_photos/backtest-plot.png)

The most informative example backtest plot is shown at the end of this README to help you determine which tickers to choose. See `repo_photos/backtest-1.png` for the best example.


## Troubleshooting & Notes


### FFmpeg Not Found: `FileNotFoundError: [Errno 2] No such file or directory: 'ffmpeg'`

Some parts of the backtest or plotting tools may require `ffmpeg` for video generation or processing. If you get `ffmpeg` errors, install ffmpeg.

- macOS (Homebrew):

```bash
brew install ffmpeg
```

- Linux (Debian/Ubuntu):

```bash
sudo apt update
sudo apt install ffmpeg
```

- Windows (via Chocolatey):

```ps
choco install ffmpeg
```

After installing, make sure `ffmpeg` is on your PATH. Test with:

```bash
ffmpeg -version
```

### Permissions or External Drive Issues

If you run the notebook from an external drive, ensure you have write permissions and the drive is formatted with a filesystem that handles macOS metadata as you expect. For long-term storage, consider APFS or HFS+ if you rely on macOS resource forks, or be prepared to use `dot_clean` when moving files.

If you accidentally committed `config.json` containing your API key and want to remove it from the repository, you can run:

```bash
git rm --cached config.json
git commit -m "Remove local config file with API key"
git push
```

If you pushed the key to a remote and want it removed from commit history, consider using the BFG Repo-Cleaner or `git filter-branch` — follow GitHub docs for removing sensitive data from a repository.

> **IMPORTANT**: `config.json` is included in `.gitignore` to prevent accidental commits of your API key. Use `config.json.example` and copy it locally to `config.json`, then keep `config.json` private.

### API Call Limits

AlphaVantage limits calls per minute for free accounts. This notebook introduces an `api_call_delay` variable (default 15s) to reduce rate-limit errors. You can reduce the number of tickers or increase the delay to avoid throttling.


## Example Commands — Quick Running 

```bash
# Run jupyter lab in repo root, then open the notebooks
source venv/bin/activate
jupyter lab
```

or run a single notebook from command line (headless) with `nbconvert` (if needed):

```bash
pip install nbconvert
jupyter nbconvert --to notebook --execute 1-produce_data.ipynb
jupyter nbconvert --to notebook --execute 2-backtest.ipynb
```


## Contributions & Support

If you find bugs or want to contribute fixes or improvements, please fork the repo or open issues.

If you'd like a guided walkthrough video, check out the LosingLoonies YouTube channel:

- Channel: https://www.youtube.com/@losingloonies
- Example Video: https://www.youtube.com/watch?v=s_26NVlO4tg


---

Backtest example :

![Backtest Example End](repo_photos/backtest-1.png)
