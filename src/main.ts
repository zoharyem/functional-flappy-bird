/**
 * Inside this file you will use the classes and functions from rx.js
 * to add visuals to the svg element in index.html, animate them, and make them interactive.
 *
 * Study and complete the tasks in observable exercises first to get ideas.
 *
 * Course Notes showing Asteroids in FRP: https://tgdwyer.github.io/asteroids/
 *
 * You will be marked on your functional programming style
 * as well as the functionality that you implement.
 *
 * Document your code!
 */

import "./style.css";

import {
    Observable,
    catchError,
    filter,
    fromEvent,
    interval,
    map,
    scan,
    switchMap,
    take,
    delay,
    of,
    mergeMap,
    skip,
    merge,
    takeWhile,
    startWith,
    concat,
} from "rxjs";
import { fromFetch } from "rxjs/fetch";
import { Key, State, Body } from "./types.ts";
import { render } from "./view.ts";
import { GameOver, GamePipeSpawn, Tick, Jump, Action } from "./state.ts";

/** Constants */

export const Viewport = {
    CANVAS_WIDTH: 600,
    CANVAS_HEIGHT: 400,
} as const;

export const Birb = {
    WIDTH: 42,
    HEIGHT: 30,
} as const;

export const Constants = {
    PIPE_WIDTH: 50,
    TICK_RATE_MS: 20, // Might need to change this!
    GRAVITY: 1,
    GROUND: 370,
    CEILING: 0,
    PIPE_SPEED: -5,
    SEED: 69,
} as const;

const initialState: State = {
    gameEnd: false,
    gamePipes: [],
    exit: [],
    birb: createBirb(),
    objCount: 0,
    gravity: Constants.GRAVITY,
    gameScore: 0,
    passedRecentPipe: false,
    lives: 3,
};

/**
 * Creates a pair of pipes for the game, one on top and one on bottom, leaving a vertical gap.
 *
 * @param s - The current game state, used to determine pipe IDs
 * @param gap_y - The vertical center of the gap (as a fraction of canvas height)
 * @param gap_height - The height of the gap (as a fraction of canvas height)
 * @returns A read-only array containing two pipe bodies (top and bottom)
 */
export function createPipeSet(
    s: State,
    gap_y: number,
    gap_height: number,
): ReadonlyArray<Body> {
    const pipeGapY = gap_y * Viewport.CANVAS_HEIGHT; // vertical center of the gap
    const pipeGapHeight = gap_height * Viewport.CANVAS_HEIGHT;

    return [
        createPipe(s.objCount, 0, pipeGapY - pipeGapHeight / 2),
        createPipe(
            s.objCount + 1,
            pipeGapY + pipeGapHeight / 2,
            Viewport.CANVAS_HEIGHT - (pipeGapY + pipeGapHeight / 2),
        ),
    ];
}

/**
 * Function for creating a pipe
 * @param idNum the number that will form its ID
 * @param yPos bottom most y-position of the pipe/ the rectangle representing it.
 * @param height the height of the pipe
 * @returns a Body representing a pipe.
 */
function createPipe(idNum: number, yPos: number, height: number): Body {
    return {
        id: `pipe${idNum}`,
        xPos: Viewport.CANVAS_WIDTH,
        yPos: yPos,
        width: Constants.PIPE_WIDTH,
        height: height,
        xVelocity: Constants.PIPE_SPEED, // moves left every tick
        yVelocity: 0,
    };
}

/**
 * A function that creats a birb object
 * @returns a Body representing a birb
 */
export function createBirb(): Body {
    return {
        id: "birb",
        xPos: Viewport.CANVAS_WIDTH * 0.3 - Birb.WIDTH / 2,
        yPos: Viewport.CANVAS_HEIGHT / 2 - Birb.HEIGHT / 2,
        width: Birb.WIDTH,
        height: Birb.HEIGHT,
        xVelocity: 0,
        yVelocity: 0,
    };
}

// RNG SAMPLED FROM APPLIED 4 FIT2102
//===========================================================================================================
//Sampled code from ***Applied 4***
abstract class RNG {
    private static m = 0x80000000; // 2^31
    private static a = 1103515245;
    private static c = 12345;

    public static hash = (seed: number): number =>
        (RNG.a * seed + RNG.c) % RNG.m;

    public static scale = (hash: number): number =>
        (2 * hash) / (RNG.m - 1) - 1; // in [-1, 1]
}

/**
 * Sampled code from ***Applied 4***
 * Converts values in a stream to random numbers in the range [-1, 1]
 *
 * This usually would be implemented as an RxJS operator, but that is currently
 * beyond the scope of this course.
 *
 * @param source$ The source Observable, elements of this are replaced with random numbers
 * @param seed The seed for the random number generator
 */
export function createRngStreamFromSource<T>(source$: Observable<T>) {
    return function createRngStream(seed: number = 0): Observable<number> {
        const randomNumberStream = source$.pipe(
            scan(acc => (acc = RNG.hash(acc)), seed),
            map(rand => RNG.scale(rand)),
        );
        return randomNumberStream;
    };
}

//===========================================================================================================

// a function used to move objects
//***samples from ateriods example */
export const moveObj = (object: Body) =>
    <Body>{
        ...object,
        xPos: object.xPos + object.xVelocity,
    };

// An observable that emits the model data (game state) used to render side effects
export const state$ = (csvContents: string): Observable<State> => {
    /** User input */

    const key$ = fromEvent<KeyboardEvent>(document, "keypress");
    const fromKey = (keyCode: Key) =>
        key$.pipe(filter(({ code }) => code === keyCode));

    /** Determines the rate of time steps */

    const jump$: Observable<Jump> = fromEvent<KeyboardEvent>(
        document,
        "keydown",
    ).pipe(
        filter(e => e.key === " "),
        map(_ => new Jump()),
    );

    // 'random' numbers are fed through to the tick stream as a collision could occur at any tick.
    const Tick$ = createRngStreamFromSource(interval(Constants.TICK_RATE_MS))(
        Constants.SEED,
    ).pipe(map(rand => new Tick(rand)));

    const restart$: Observable<Action> = fromEvent<KeyboardEvent>(
        document,
        "keydown",
    ).pipe(
        filter(e => e.key === "r"),
        map(_ => new GameOver()),
    );

    // an observable that emmits each pipe's data from the csv one by one with each delayed according to the csv file
    // skips first value to avoid csv titles
    const pipeSpawner$: Observable<Action> = of(csvContents).pipe(
        mergeMap(csvContents => {
            //**Extracting gamePipes data from csv string into 2D array*/
            const gamePipes: ReadonlyArray<string> = csvContents.split("\r\n");
            const gamePipeVals: ReadonlyArray<ReadonlyArray<string>> =
                gamePipes.map(pipes => pipes.split(","));

            //creating an observable out of the game's pipes
            //this is an observable conatining arrays which each represent a pipe from the csv file
            return of(...gamePipeVals).pipe(skip(1)); // skip csv titles
        }),
        mergeMap(gamePipe =>
            of(
                new GamePipeSpawn(Number(gamePipe[0]), Number(gamePipe[1])),
            ).pipe(
                delay(1000 * Number(gamePipe[2])), // set delay of pipe equal to value from csv in seconds
            ),
        ),
    );

    const gameTimeline$ = concat(
        pipeSpawner$,
        of(new GameOver()).pipe(delay(3000)),
    ); //pipes are emmited and the game ends 3 seconds after they stop.

    // all game actions are placed into a single stream of observables
    // each action class is called to create a new game state as it enters
    // game states are accumulated using a scanner
    const actions$: Observable<State> = merge(
        gameTimeline$,
        Tick$,
        jump$,
        restart$,
    ).pipe(scan((state, action) => reduceState(state, action), initialState));

    return restart$.pipe(
        startWith(null),
        switchMap(_ => actions$.pipe(takeWhile(state => !state.gameEnd, true))),
    );
};

/**
 * reduce state function ***taken from asteroids sample code***
 * state transducer
 * @param s input State
 * @param action type of action to apply to the State
 * @returns a new State
 */
const reduceState = (s: State, action: Action) => action.apply(s);

// The following simply runs your main function on load.  Make sure to leave it in place.
// You should not need to change this, beware if you are.
if (typeof window !== "undefined") {
    const { protocol, hostname, port } = new URL(import.meta.url);
    const baseUrl = `${protocol}//${hostname}${port ? `:${port}` : ""}`;
    const csvUrl = `${baseUrl}/assets/map.csv`;

    // Get the file from URL
    const csv$ = fromFetch(csvUrl).pipe(
        switchMap(response => {
            if (response.ok) {
                return response.text();
            } else {
                throw new Error(`Fetch error: ${response.status}`);
            }
        }),
        catchError(err => {
            console.error("Error fetching the CSV file:", err);
            throw err;
        }),
    );

    // Observable: wait for first user click
    const click$ = fromEvent(document.body, "mousedown").pipe(take(1));
    csv$.pipe(
        switchMap(contents =>
            // On click - start the game
            click$.pipe(switchMap(() => state$(contents))),
        ),
    ).subscribe(render());
}
