document.addEventListener('DOMContentLoaded', () => {
    const loadingSpinner = document.getElementById('loading');
    const lottoDisplay = document.getElementById('lotto-display');
    const generateBtn = document.getElementById('generate-btn');
    const topNumbersContainer = document.getElementById('top-numbers');

    const NUM_DRAWS_TO_ANALYZE = 100;
    const LOTTO_MAX_NUMBER = 45;

    let numberFrequencies = [];
    let topTenNumbers = [];

    // CORS 문제를 우회하기 위한 프록시 URL
    const CORS_PROXY = 'https://api.allorigins.win/raw?url=';

    /**
     * 특정 회차의 로또 데이터를 가져옵니다.
     * @param {number} drawNo - 가져올 회차 번호
     * @returns {Promise<object | null>} 로또 데이터 객체 또는 실패 시 null
     */
    async function fetchLottoData(drawNo) {
        const apiUrl = `https://www.dhlottery.co.kr/common.do?method=getLottoNumber&drwNo=${drawNo}`;
        try {
            const response = await fetch(`${CORS_PROXY}${encodeURIComponent(apiUrl)}`);
            if (!response.ok) {
                console.error(`HTTP error! status: ${response.status} for draw ${drawNo}`);
                return null;
            }
            const data = await response.json();
            if (data.returnValue === 'fail') {
                // console.warn(`API returned 'fail' for draw ${drawNo}. It might be a future draw.`);
                return null;
            }
            return data;
        } catch (error) {
            console.error(`Fetch error for draw ${drawNo}:`, error);
            return null;
        }
    }

    /**
     * 최신 로또 회차 번호를 계산합니다.
     * @returns {number} 최신 회차 번호
     */
    function getLatestDrawNumber() {
        const firstDrawDate = new Date('2002-12-07T21:00:00+09:00'); // 1회차 추첨일
        const now = new Date();
        const diff = now.getTime() - firstDrawDate.getTime();
        const weeks = Math.floor(diff / (1000 * 60 * 60 * 24 * 7));
        return weeks + 1;
    }

    /**
     * 로또 번호를 분석하여 빈도수를 계산합니다.
     * @param {Array<object>} draws - 분석할 로또 데이터 배열
     * @returns {{frequencies: Array<number>, topTen: Array<{number: number, count: number}>}} 
     */
    function analyzeNumbers(draws) {
        const frequencies = new Array(LOTTO_MAX_NUMBER + 1).fill(0);
        draws.forEach(draw => {
            if (draw) {
                for (let i = 1; i <= 6; i++) {
                    const num = draw[`drwtNo${i}`];
                    frequencies[num]++;
                }
                 // 보너스 번호도 포함하여 분석
                 frequencies[draw.bnusNo]++;
            }
        });

        const numberCounts = frequencies.map((count, number) => ({ number, count })).slice(1);
        numberCounts.sort((a, b) => b.count - a.count);

        const topTen = numberCounts.slice(0, 10);

        return { frequencies, topTen };
    }

    /**
     * 가중치를 기반으로 6개의 로또 번호를 추첨합니다.
     * @param {Array<number>} frequencies - 번호별 빈도수 배열
     * @returns {Array<number>} 추첨된 6개의 번호
     */
    function generateWeightedNumbers(frequencies) {
        const weightedPool = [];
        frequencies.forEach((count, number) => {
            if (number > 0) {
                 // 최소 1번은 포함하여 모든 번호가 추첨될 기회를 가짐
                for (let i = 0; i < count + 1; i++) {
                    weightedPool.push(number);
                }
            }
        });

        const result = new Set();
        while (result.size < 6) {
            const randomIndex = Math.floor(Math.random() * weightedPool.length);
            result.add(weightedPool[randomIndex]);
        }

        return Array.from(result).sort((a, b) => a - b);
    }

    /**
     * 추첨된 번호를 화면에 공 모양으로 표시합니다.
     * @param {Array<number>} numbers - 표시할 번호 배열
     */
    function displayLottoNumbers(numbers) {
        lottoDisplay.innerHTML = '';
        lottoDisplay.style.opacity = 0;

        numbers.forEach((number, index) => {
            const ball = document.createElement('div');
            ball.className = 'lotto-ball';
            ball.textContent = number;
            
            // 번호 범위에 따라 다른 색상 적용
            if (number <= 10) ball.classList.add('ball-color-3'); // Yellow
            else if (number <= 20) ball.classList.add('ball-color-4'); // Blue
            else if (number <= 30) ball.classList.add('ball-color-1'); // Red
            else if (number <= 40) ball.classList.add('ball-color-6'); // Gray/Brown
            else ball.classList.add('ball-color-2'); // Green
            
            lottoDisplay.appendChild(ball);
        });

        // Fade in animation
        setTimeout(() => lottoDisplay.style.opacity = 1, 10);
    }

     /**
     * 가장 많이 나온 상위 10개 번호를 화면에 표시합니다.
     * @param {Array<{number: number, count: number}>} topNumbers - 상위 10개 번호 정보
     */
    function displayTopNumbers(topNumbers) {
        topNumbersContainer.innerHTML = '';
        topNumbers.forEach(item => {
            const topNumberEl = document.createElement('div');
            topNumberEl.className = 'top-number-item';

            const ball = document.createElement('div');
            ball.className = 'top-number-ball';
            ball.textContent = item.number;

            const count = document.createElement('span');
            count.textContent = `${item.count}회`;

            topNumberEl.appendChild(ball);
            topNumberEl.appendChild(count);
            topNumbersContainer.appendChild(topNumberEl);
        });
    }

    /**
     * 애플리케이션 초기화 함수
     */
    async function init() {
        generateBtn.disabled = true;
        loadingSpinner.style.display = 'block';

        const latestDrawNo = getLatestDrawNumber();
        const promises = [];
        for (let i = 0; i < NUM_DRAWS_TO_ANALYZE; i++) {
            promises.push(fetchLottoData(latestDrawNo - i));
        }

        try {
            const draws = await Promise.all(promises);
            const validDraws = draws.filter(d => d !== null);

            if (validDraws.length === 0) {
                lottoDisplay.innerHTML = '<p style="color: red;">데이터를 불러오는 데 실패했습니다. 잠시 후 다시 시도해주세요.</p>';
                return;
            }

            const analysis = analyzeNumbers(validDraws);
            numberFrequencies = analysis.frequencies;
            topTenNumbers = analysis.topTen;

            displayTopNumbers(topTenNumbers);
            
            // 초기 번호 세트 표시
            const initialNumbers = generateWeightedNumbers(numberFrequencies);
            displayLottoNumbers(initialNumbers);

        } catch (error) {
            console.error('Initialization failed:', error);
            lottoDisplay.innerHTML = '<p style="color: red;">초기화 중 오류가 발생했습니다.</p>';
        } finally {
            loadingSpinner.style.display = 'none';
            generateBtn.disabled = false;
        }
    }

    generateBtn.addEventListener('click', () => {
        if (numberFrequencies.length > 0) {
            const newNumbers = generateWeightedNumbers(numberFrequencies);
            displayLottoNumbers(newNumbers);
        }
    });

    // 애플리케이션 시작
    init();
});
