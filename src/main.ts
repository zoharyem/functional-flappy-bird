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
    delay, // Imported 
    of, // Imported 
    from, // Imported
    mergeMap, // Imported
    skip,
    Subscription,
    concatMap,
    merge,
    takeWhile,
    startWith,
    Subject,
    withLatestFrom,
    endWith,
    concat,
} from "rxjs";
import { fromFetch } from "rxjs/fetch";
import { Pipe } from "stream";
import { Key, State, Body} from "./types.ts";
import { render } from "./view.ts";
import { exit } from "process";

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
    TICK_RATE_MS:20, // Might need to change this!
    GRAVITY: 1,
    GROUND: 370,
    CEILING: 0,
    PIPE_SPEED: -5,
    SEED: 69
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
    lives: 3000
};

/**
 * Updates the state by proceeding with one time step.
 *
 * @param s Current state
 * @returns Updated state
 */
const tick = (s: State) => s;

// outlines a class template for classes that represent an action.
// Action applies a state change to the game. for example, creating a new object
// sampled from class asteriods example
interface Action {
  apply(s: State): State;
}

class Jump implements Action{
    constructor() {} 
    apply = (s: State): State => (
        {...s,
        birb: {
            ...s.birb,
            yVelocity: -10
        }
        }
    );
}

class Restart implements Action{
    constructor() {} 
    apply = (s: State): State => (
        {...s,
            gameEnd: true
        }
    );
}

class GameOver implements Action{
    constructor() {} 
    apply = (s: State): State => (
        {...s,
            gameEnd: true
        }
    );
}


// an action that spawns a pipe in the game, returning a new state from the apply fucntion.
class GamePipeSpawn implements Action {
    constructor(
        public readonly gap_y:number, 
        public readonly gap_height: number) {}
    apply = (s: State): State => (
        {...s,
        gamePipes: s.gamePipes.concat(createPipeSet(s, this.gap_y, this.gap_height)),
        objCount: s.objCount + 2,
        passedRecentPipe: false
    })
}

// an action triggers a tick in the game
class Tick implements Action {

     readonly rand: number;

    constructor(rand: number) {
        this.rand = rand + 1;
    }
    apply = (s: State): State => {
        const expire = (body: Body): boolean => (body.xPos + body.width) < 0; // checks if the object has gone out of view
        const expiredPipes: ReadonlyArray<Body> = s.gamePipes.filter(expire)
        const activePipes: ReadonlyArray<Body> = s.gamePipes.filter(body => !expire(body))

        return Tick.handleCollisions(this.rand, {
            ...s,
            gamePipes: activePipes.map(moveObj),
            exit: expiredPipes,
            birb: {
                ...s.birb,
                yVelocity: s.birb.yVelocity + s.gravity,
                yPos: (s.birb.yPos + s.birb.yVelocity > Constants.GROUND? // if the birds new position is below the ground
                        Constants.GROUND:
                            Constants.CEILING > s.birb.yPos + s.birb.yVelocity? // if the birds new position is above the ceiling
                                    Constants.CEILING:
                        s.birb.yPos + s.birb.yVelocity)},

            gameScore: !s.passedRecentPipe && s.gamePipes.length > 0 && s.gamePipes[s.gamePipes.length -1].xPos < s.birb.xPos?
                 s.gameScore + 1: s.gameScore,

            passedRecentPipe: s.gamePipes.length > 0 && s.gamePipes[s.gamePipes.length -1].xPos < s.birb.xPos? true: false,

            gameEnd: s.lives <= 0
        })
    }

    static handleCollisions = (rand: number, s: State): State => {
        const 
            bodyOutOfYBounds = (body: Body): number | null => 
                body.yPos >= Constants.GROUND? -1:
                body.yPos <= Constants.CEILING? 1: 0,

            bodyCollidedbody = (bodyA: Body, bodyB: Body) => 
                !(bodyA.xPos + bodyA.width < bodyB.xPos || 
                    bodyA.xPos > bodyB.xPos + bodyB.width ||
                    bodyA.yPos + bodyA.height < bodyB.yPos || 
                    bodyA.yPos > bodyB.yPos + bodyB.height),

            birbCollidedboarder = bodyOutOfYBounds(s.birb),

            birbCollidedPipe = (():number => {
                const collidedpipes = s.gamePipes.filter(pipe => bodyCollidedbody(pipe, s.birb))
                return collidedpipes.length? 
                    collidedpipes[0].yPos === 0? 1: -1:
                    0
            })();
        return ({...s,
                birb: {...s.birb,
                        yVelocity: birbCollidedboarder? rand*10*birbCollidedboarder:  //s.birb.yVelocity: // multipled random * birbCollidedboarder
                                birbCollidedPipe? rand*10* birbCollidedPipe:
                        s.birb.yVelocity 
                },
                lives: birbCollidedboarder || birbCollidedPipe? s.lives - 1: s.lives,
        })
    }
};


// function for creating a set of pipes body
// code follows sample exmaple
function createPipeSet(s: State, gap_y:number, gap_height: number):ReadonlyArray<Body> {
    const pipeGapY = gap_y*Viewport.CANVAS_HEIGHT; // vertical center of the gap
    const pipeGapHeight = gap_height*Viewport.CANVAS_HEIGHT;

    return [ {
        id: `pipe${s.objCount}`,
        xPos: Viewport.CANVAS_WIDTH,
        yPos: 0,
        width: Constants.PIPE_WIDTH,
        height: pipeGapY - pipeGapHeight / 2,
        xVelocity: Constants.PIPE_SPEED, // moves left every tick
        yVelocity: 0,
    },{
        id: `pipe${s.objCount + 1}`,
        xPos: Viewport.CANVAS_WIDTH,
        yPos: pipeGapY + pipeGapHeight / 2,
        width: Constants.PIPE_WIDTH,
        height: Viewport.CANVAS_HEIGHT - (pipeGapY + pipeGapHeight / 2),
        xVelocity: Constants.PIPE_SPEED, // moves left every tick
        yVelocity: 0
    },  
]
}

function createBirb(): Body {
    return {
        id: 'birb',
        xPos: Viewport.CANVAS_WIDTH * 0.3 - Birb.WIDTH / 2,
        yPos: Viewport.CANVAS_HEIGHT / 2 - Birb.HEIGHT / 2,
        width: Birb.WIDTH,
        height: Birb.HEIGHT,
        xVelocity: 0,
        yVelocity: 0
    }
}

// RNG SAMPLED FROM APPLIED 4 FIT2102
//===========================================================================================================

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
 * Converts values in a stream to random numbers in the range [-1, 1]
 *
 * This usually would be implemented as an RxJS operator, but that is currently
 * beyond the scope of this course.
 *
 * @param source$ The source Observable, elements of this are replaced with random numbers
 * @param seed The seed for the random number generator
 */
export function createRngStreamFromSource<T>(source$: Observable<T>) {
    return function createRngStream(
        seed: number = 0,
    ): Observable<number> {
        const randomNumberStream = source$.pipe(
            scan(acc => acc = RNG.hash(acc), seed),
            map(rand => RNG.scale(rand))
        );
        return randomNumberStream;
    };
}

//===========================================================================================================

// function for creating a pipe body
// function createPipe(s: State, height:number, y: number):Body {
//     return {
//         id: `pipe${s.objCount}`,
//         xPos: 0,
//         yPos: 0,
//         width: Constants.PIPE_WIDTH,
//         height: 0,
//         xVelocity: -1 // moves left every tick
//     }
// }

// a function used to move objects
const moveObj = (object: Body) => <Body>{
    ...object,
    xPos: object.xPos + object.xVelocity
}

// An observable that emits the model data (game state) used to render side effects
export const state$ = (csvContents: string): Observable<State> => {
    /** User input */

    const key$ = fromEvent<KeyboardEvent>(document, "keypress");
    const fromKey = (keyCode: Key) =>
        key$.pipe(filter(({ code }) => code === keyCode));

    /** Determines the rate of time steps */
    
    const jump$: Observable<Jump> = 
        fromEvent<KeyboardEvent>(
        document,
        "keydown",
    ).pipe(
        filter(e => e.key === " "),
        map(_ => new Jump()),
    );

    // 'random' numbers are fed through to the tick stream as a collision could occur at any tick.
    const rngTick$ = createRngStreamFromSource(interval(Constants.TICK_RATE_MS))(Constants.SEED)
        .pipe(map(rand => new Tick(rand)));

    const restart$: Observable<Action> = 
        fromEvent<KeyboardEvent>(
        document,
        "keydown",
    ).pipe(
        filter(e => e.key === "r"),
        map(_=> new Restart())
    );

    // an observable that emmits each pipe's data from the csv one by one with each delayed according to the csv file
    // skips first value to avoid csv titles
    const pipeSpawner$: Observable<Action> = of(csvContents).pipe(
        mergeMap(csvContents => {
                    //**Extracting gamePipes data from csv string into 2D array*/
                    const gamePipes: ReadonlyArray<string> = csvContents.split("\r\n");
                    const gamePipeVals: ReadonlyArray<ReadonlyArray<string>> = gamePipes.map(pipes => pipes.split(","));
                    
                    //creating an observable out of the game's pipes
                    //this is an observable conatining arrays which each represent a pipe from the csv file
                    return of(...gamePipeVals).pipe(skip(1)) // skip csv titles
                    }
                ),
        mergeMap(gamePipe => of(new GamePipeSpawn(Number(gamePipe[0]), Number(gamePipe[1])))
        .pipe(
            delay(1000*Number(gamePipe[2])) // set delay of pipe equal to value from csv in seconds
            )
        )
    )

    const gameTimeline$ = concat(pipeSpawner$, of(new GameOver()).pipe(delay(3000)))

    // all game actions are placed into a single stream of observables 
    // each action class is called to create a new game state as it enters
    // game states are accumulated using a scanner 
    const actions$: Observable<Action> = merge(gameTimeline$, rngTick$, jump$, restart$)
            // .pipe(
            //     scan((state, action) => reduceState(state, action), initialState
            // ));
    
    // return actions$.pipe(
    //     takeWhile(state => !state.gameEnd)
    // )

    return restart$.pipe(
        startWith(null),
        switchMap(_ => actions$.pipe(
                scan((state, action) => reduceState(state, action), initialState),
                takeWhile(state => !state.gameEnd, true)
            )
        ),
    )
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