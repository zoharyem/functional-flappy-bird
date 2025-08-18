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
    concatMap
} from "rxjs";
import { fromFetch } from "rxjs/fetch";
import { Pipe } from "stream";

/** Constants */

const Viewport = {
    CANVAS_WIDTH: 600,
    CANVAS_HEIGHT: 400,
} as const;

const Birb = {
    WIDTH: 42,
    HEIGHT: 30,
} as const;

const Constants = {
    PIPE_WIDTH: 50,
    TICK_RATE_MS: 500, // Might need to change this!
} as const;

// User input

type Key = "Space";

// State processing

type State = Readonly<{
    gameEnd: boolean;
    gamePipes: ReadonlyArray<Body>;
    exit: ReadonlyArray<Body> // may need to abstract to a gernal body instead of just pipes
    objCount:number // used to create an id for each object (for now just pipes)
}>;

// A game pipe -> copied from gernate_pipes.ts 

type Body = Readonly<{
    id: string
    xPos: number, // left most x position. 
    yPos: number, // bottom most y position
    width: number,
    height: number
    xVelocity: number
}>;

// type GamePipe = Readonly<{
//     x: number,
//     y: number,
//     width: number,
//     height: number
//     fill: "green",
//     id: string
// }>;

const initialState: State = {
    gameEnd: false,
    gamePipes: [],
    exit: [],
    objCount: 0
};

/**
 * Updates the state by proceeding with one time step.
 *
 * @param s Current state
 * @returns Updated state
 */
const tick = (s: State) => s;

// Rendering (side effects)

/**
 * Brings an SVG element to the foreground.
 * @param elem SVG element to bring to the foreground
 */
const bringToForeground = (elem: SVGElement): void => {
    elem.parentNode?.appendChild(elem);
};

/**
 * Displays a SVG element on the canvas. Brings to foreground.
 * @param elem SVG element to display
 */
const show = (elem: SVGElement): void => {
    elem.setAttribute("visibility", "visible");
    bringToForeground(elem);
};

/**
 * Hides a SVG element on the canvas.
 * @param elem SVG element to hide
 */
const hide = (elem: SVGElement): void => {
    elem.setAttribute("visibility", "hidden");
};

/**
 * Creates an SVG element with the given properties.
 *
 * See https://developer.mozilla.org/en-US/docs/Web/SVG/Element for valid
 * element names and properties.
 *
 * @param namespace Namespace of the SVG element
 * @param name SVGElement name
 * @param props Properties to set on the SVG element
 * @returns SVG element
 */
const createSvgElement = (
    namespace: string | null,
    name: string,
    props: Record<string, string> = {},
): SVGElement => {
    const elem = document.createElementNS(namespace, name) as SVGElement;
    Object.entries(props).forEach(([k, v]) => elem.setAttribute(k, v));
    return elem;
};

// outlines a class template for classes that represent an action.
// Action applies a state change to the game. for example, creating a new object
interface Action {
  apply(s: State): State;
}

class jump { // will implement action

}

// an action that spawns a pipe in the game, returning a new state from the apply fucntion.
class GamePipeSpawn implements Action {
    constructor(
        public readonly gap_y:number, 
        public readonly gap_height: number) {}

    apply = (s: State) => (
        {...s,
        gamePipes: s.gamePipes.concat(createPipe(s, this.gap_y, this.gap_height)),
        objCount: s.objCount + 1
    })
}


// function for creating a set of pipes body
function createPipeSet(s: State, ap_y:number, gap_height: number):Body {
    return {
        id: `pipe${s.objCount}`,
        xPos: 0,
        yPos: 0,
        width: Constants.PIPE_WIDTH,
        height: 0,
        xVelocity: -1 // moves left every tick
    }
}

// function for creating a pipe body
function createPipe(s: State, gap_y:number, gap_height: number):Body {
    return {
        id: `pipe${s.objCount}`,
        xPos: 0,
        yPos: 0,
        width: Constants.PIPE_WIDTH,
        height: 0,
        xVelocity: -1 // moves left every tick
    }
}

// a function used to move objects passively as the game ticks.
const moveObj = (object: Body) => <Body>{
    ...object,
    xPos: object.xPos + object.xVelocity,
    yPos: object.yPos
}

const render = (): ((s: State) => void) => {
    // Canvas elements
    const gameOver = document.querySelector("#gameOver") as SVGElement;
    const container = document.querySelector("#main") as HTMLElement;

    // Text fields
    const livesText = document.querySelector("#livesText") as HTMLElement;
    const scoreText = document.querySelector("#scoreText") as HTMLElement;

    const svg = document.querySelector("#svgCanvas") as SVGSVGElement;

    svg.setAttribute(
        "viewBox",
        `0 0 ${Viewport.CANVAS_WIDTH} ${Viewport.CANVAS_HEIGHT}`,
    );
    /**
     * Renders the current state to the canvas.
     *
     * In MVC terms, this updates the View using the Model.
     *
     * @param s Current state
     */
    return (s: State) => {
        // Add birb to the main grid canvas
        const birdImg = createSvgElement(svg.namespaceURI, "image", {
            href: "assets/birb.png",
            x: `${Viewport.CANVAS_WIDTH * 0.3 - Birb.WIDTH / 2}`,
            y: `${Viewport.CANVAS_HEIGHT / 2 - Birb.HEIGHT / 2}`,
            width: `${Birb.WIDTH}`,
            height: `${Birb.HEIGHT}`,
        });
        svg.appendChild(birdImg);

        //function for rendering pipes

        // Draw a static pipe as a demonstration
        const pipeGapY = 200; // vertical center of the gap
        const pipeGapHeight = 100;

        // Top pipe
        const pipeTop = createSvgElement(svg.namespaceURI, "rect", {
            x: "150",
            y: "0",
            width: `${Constants.PIPE_WIDTH}`,
            height: `${pipeGapY - pipeGapHeight / 2}`,
            fill: "green",
        });

        // Bottom pipe
        const pipeBottom = createSvgElement(svg.namespaceURI, "rect", {
            x: "150",
            y: `${pipeGapY + pipeGapHeight / 2}`,
            width: `${Constants.PIPE_WIDTH}`,
            height: `${Viewport.CANVAS_HEIGHT - (pipeGapY + pipeGapHeight / 2)}`,
            fill: "green",
        });

        svg.appendChild(pipeTop);
        svg.appendChild(pipeBottom);
    };
};

export const state$ = (csvContents: string): Observable<State> => {
    /** User input */

    const key$ = fromEvent<KeyboardEvent>(document, "keypress");
    const fromKey = (keyCode: Key) =>
        key$.pipe(filter(({ code }) => code === keyCode));

    /** Determines the rate of time steps */
    const tick$ = interval(Constants.TICK_RATE_MS);


    // an observable that emmits each pipe's data from the csv one by one with each delayed according to the csv file
    // skips first value to avoid csv titles
    const csv$ = of(csvContents).pipe(
        mergeMap(csvContents => {
                    //**Extracting gamePipes data from csv string into 2D array*/
                    const gamePipes: ReadonlyArray<string> = csvContents.split("\r\n");
                    const gamePipeVals: ReadonlyArray<ReadonlyArray<string>> = gamePipes.map(pipes => pipes.split(","));
                    
                    //creating an observable out of the game's pipes
                    //this is an observable conatining arrays which each represent a pipe from the csv file
                    return of(...gamePipeVals).pipe(skip(20)) // CHANGE BACK to skip 1
                    }
                ),
        mergeMap(gamePipe => of(new GamePipeSpawn(Number(gamePipe[0]), Number(gamePipe[1])))
        .pipe(
            delay(2000), // CHANGE BACK to delay(1000*Number(gamePipe[2]))
            map(gamePipe => {
                gamePipe.apply
                return gamePipe
            })
        )),
    ).subscribe(console.log)


    //obserable which scans together game states
    return tick$.pipe
        (
            scan((s: State) => (
                { 
                    gameEnd: false, 
                    gamePipes: [],
                    exit: [],
                    objCount: 0

                }), initialState),  
            );
};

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
